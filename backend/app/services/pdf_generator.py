"""
Generates the end-of-session ergonomic assessment PDF using ReportLab, with
matplotlib-rendered charts embedded as images. No claims of medical diagnosis
are made anywhere in this report - see the observation/impact wording below.
"""

from __future__ import annotations

import io
from datetime import datetime

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak, HRFlowable,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER

from app.services.session_store import SessionData
from app.services.posture_rules import overall_score, grade, risk_level

PRIMARY = colors.HexColor("#0F766E")
DARK = colors.HexColor("#0B1220")
MUTED = colors.HexColor("#64748B")
DANGER = colors.HexColor("#DC2626")
WARN = colors.HexColor("#D97706")
OK = colors.HexColor("#16A34A")

BODY_PART_ADVICE = {
    "Neck": {
        "observation": "Average neck flexion exceeded the recommended range during the session.",
        "impact": "Possible neck strain due to prolonged forward head posture.",
        "suggestion": "Raise the monitor to eye level and take a 30-second neck stretch break every 30 minutes.",
    },
    "Shoulders": {
        "observation": "Shoulders were frequently rounded or uneven relative to the horizontal.",
        "impact": "Shoulder elevation may contribute to muscle fatigue.",
        "suggestion": "Relax shoulders down and back; check armrest height so shoulders aren't shrugging.",
    },
    "Upper Back": {
        "observation": "Upper spine showed a forward-leaning trend beyond the ergonomic threshold.",
        "impact": "Frequent slouching can increase spinal stress.",
        "suggestion": "Use lumbar support and sit back fully in the chair rather than leaning toward the screen.",
    },
    "Lower Back": {
        "observation": "Lower back inclination exceeded the recommended range in multiple frames.",
        "impact": "Increased risk of lower back discomfort.",
        "suggestion": "Keep hips at the back of the seat and consider a lumbar cushion.",
    },
    "Hips": {
        "observation": "Hip alignment was uneven, indicating possible weight shifting to one side.",
        "impact": "Sustained asymmetry can contribute to lower back and hip discomfort.",
        "suggestion": "Distribute weight evenly on both hips and avoid crossing legs for long periods.",
    },
    "Knees": {
        "observation": "Noticeable asymmetry was detected between left and right knee angles.",
        "impact": "May indicate uneven weight bearing between legs.",
        "suggestion": "Keep feet flat on the floor, roughly shoulder-width apart, with knees at ~90 degrees when seated.",
    },
}


def _styles():
    ss = getSampleStyleSheet()
    ss.add(ParagraphStyle(name="TitleBig", fontSize=22, leading=26, textColor=DARK, fontName="Helvetica-Bold"))
    ss.add(ParagraphStyle(name="SubTitle", fontSize=11, leading=14, textColor=MUTED))
    ss.add(ParagraphStyle(name="Section", fontSize=14, leading=18, textColor=PRIMARY, fontName="Helvetica-Bold", spaceBefore=14, spaceAfter=6))
    ss.add(ParagraphStyle(name="Body", fontSize=9.5, leading=13.5, textColor=DARK))
    ss.add(ParagraphStyle(name="Center", parent=ss["Body"], alignment=TA_CENTER))
    return ss


def _pie_chart(percent_correct: float, percent_incorrect: float) -> Image:
    fig, ax = plt.subplots(figsize=(2.6, 2.6), dpi=200)
    values = [percent_correct, percent_incorrect]
    labels = ["Correct", "Incorrect"]
    colors_ = ["#16A34A", "#DC2626"]
    if sum(values) == 0:
        values = [1]
        labels = ["No data"]
        colors_ = ["#94A3B8"]
    ax.pie(values, labels=labels, autopct="%1.0f%%", colors=colors_, textprops={"fontsize": 8})
    ax.set_title("Posture Correctness", fontsize=9)
    buf = io.BytesIO()
    fig.tight_layout()
    fig.savefig(buf, format="png", transparent=True)
    plt.close(fig)
    buf.seek(0)
    return Image(buf, width=65 * mm, height=65 * mm)


def _bar_chart(sub_scores: dict[str, float]) -> Image:
    fig, ax = plt.subplots(figsize=(4.6, 2.6), dpi=200)
    labels = ["Neck", "Back", "Shoulder", "Hip", "Knee"]
    keys = ["neck_score", "back_score", "shoulder_score", "hip_score", "knee_score"]
    values = [sub_scores.get(k, 0) for k in keys]
    bar_colors = ["#16A34A" if v >= 75 else "#D97706" if v >= 55 else "#DC2626" for v in values]
    ax.bar(labels, values, color=bar_colors)
    ax.set_ylim(0, 100)
    ax.set_ylabel("Score", fontsize=8)
    ax.tick_params(labelsize=8)
    for spine in ("top", "right"):
        ax.spines[spine].set_visible(False)
    buf = io.BytesIO()
    fig.tight_layout()
    fig.savefig(buf, format="png", transparent=True)
    plt.close(fig)
    buf.seek(0)
    return Image(buf, width=115 * mm, height=65 * mm)


def _avg(values: list[float]) -> float:
    return round(sum(values) / len(values), 1) if values else 0.0


def build_report_pdf(session: SessionData) -> bytes:
    ss = _styles()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        topMargin=18 * mm, bottomMargin=16 * mm, leftMargin=18 * mm, rightMargin=18 * mm,
    )
    story = []

    total = len(session.readings)
    correct = sum(1 for r in session.readings if r.is_correct)
    incorrect = total - correct
    pct_correct = round((correct / total) * 100, 1) if total else 0.0
    pct_incorrect = round(100 - pct_correct, 1) if total else 0.0

    avg_neck = round(session.neck_angle_sum / total, 1) if total else 0.0
    avg_spine = round(session.spine_angle_sum / total, 1) if total else 0.0

    avg_sub_scores = {
        "neck_score": _avg([s["neck_score"] for s in session.sub_score_history]),
        "back_score": _avg([s["back_score"] for s in session.sub_score_history]),
        "shoulder_score": _avg([s["shoulder_score"] for s in session.sub_score_history]),
        "hip_score": _avg([s["hip_score"] for s in session.sub_score_history]),
        "knee_score": _avg([s["knee_score"] for s in session.sub_score_history]),
    }
    score = overall_score(avg_sub_scores) if session.sub_score_history else 0.0
    risk = risk_level(score)
    letter_grade = grade(score)

    duration_s = (session.ended_at or 0) - session.started_at
    minutes, seconds = divmod(int(max(duration_s, 0)), 60)

    most_common_issue = session.issue_counter.most_common(1)
    most_common_issue = most_common_issue[0][0] if most_common_issue else "None detected"

    # ---- Header ----
    story.append(Paragraph("PostureGuard", ss["TitleBig"]))
    story.append(Paragraph("Ergonomic Posture Assessment Report", ss["SubTitle"]))
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", color=PRIMARY, thickness=1.4))
    story.append(Spacer(1, 8))

    meta_table = Table([
        ["Date", datetime.fromtimestamp(session.started_at).strftime("%d %b %Y"),
         "Time", datetime.fromtimestamp(session.started_at).strftime("%I:%M %p")],
        ["Session Duration", f"{minutes}m {seconds}s",
         "Frames Analyzed", str(total)],
    ], colWidths=[36 * mm, 45 * mm, 36 * mm, 45 * mm])
    meta_table.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TEXTCOLOR", (0, 0), (0, -1), MUTED),
        ("TEXTCOLOR", (2, 0), (2, -1), MUTED),
        ("FONTNAME", (1, 0), (1, -1), "Helvetica-Bold"),
        ("FONTNAME", (3, 0), (3, -1), "Helvetica-Bold"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 10))

    # ---- Summary ----
    story.append(Paragraph("Session Summary", ss["Section"]))
    grade_color = OK if score >= 85 else WARN if score >= 55 else DANGER
    summary_table = Table([
        ["Overall Score", "Grade", "Risk Level"],
        [f"{score}/100", letter_grade, risk],
    ], colWidths=[54 * mm, 54 * mm, 54 * mm])
    summary_table.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("TEXTCOLOR", (0, 0), (-1, 0), MUTED),
        ("FONTSIZE", (0, 1), (-1, 1), 18),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("TEXTCOLOR", (0, 1), (0, 1), grade_color),
        ("TEXTCOLOR", (1, 1), (1, 1), grade_color),
        ("TEXTCOLOR", (2, 1), (2, 1), grade_color),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 10))

    charts_row = Table([[_pie_chart(pct_correct, pct_incorrect), _bar_chart(avg_sub_scores)]], colWidths=[70*mm, 120*mm])
    charts_row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE")]))
    story.append(charts_row)
    story.append(Spacer(1, 6))

    stats_table = Table([
        ["Average Neck Angle", f"{avg_neck}°", "Average Spine Angle", f"{avg_spine}°"],
        ["Max Forward Lean", f"{round(session.max_forward_lean, 1)}°", "Longest Incorrect Streak", f"{round(session.longest_incorrect_streak, 1)}s"],
        ["Most Common Issue", most_common_issue, "Correct Posture %", f"{pct_correct}%"],
    ], colWidths=[42*mm, 45*mm, 47*mm, 42*mm])
    stats_table.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("TEXTCOLOR", (0, 0), (0, -1), MUTED),
        ("TEXTCOLOR", (2, 0), (2, -1), MUTED),
        ("FONTNAME", (1, 0), (1, -1), "Helvetica-Bold"),
        ("FONTNAME", (3, 0), (3, -1), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(stats_table)

    # ---- Body-part analysis ----
    story.append(Paragraph("Body Analysis", ss["Section"]))
    part_scores = {
        "Neck": avg_sub_scores["neck_score"],
        "Shoulders": avg_sub_scores["shoulder_score"],
        "Upper Back": avg_sub_scores["back_score"],
        "Lower Back": avg_sub_scores["back_score"],
        "Hips": avg_sub_scores["hip_score"],
        "Knees": avg_sub_scores["knee_score"],
    }
    rows = [["Body Part", "Score", "Observation", "Likely Impact", "Suggestion"]]
    for part, part_score in part_scores.items():
        advice = BODY_PART_ADVICE[part]
        if part_score >= 85:
            observation = f"{part} stayed within the recommended ergonomic range for most of the session."
            impact = "Low risk of discomfort from this body part."
            suggestion = "Keep up the current positioning."
        else:
            observation = advice["observation"]
            impact = advice["impact"]
            suggestion = advice["suggestion"]
        rows.append([
            part, f"{part_score}",
            Paragraph(observation, ss["Body"]),
            Paragraph(impact, ss["Body"]),
            Paragraph(suggestion, ss["Body"]),
        ])
    body_table = Table(rows, colWidths=[20*mm, 14*mm, 45*mm, 40*mm, 57*mm], repeatRows=1)
    body_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), DARK),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, 0), 8.5),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 1), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(body_table)

    story.append(Paragraph(
        "Note: the observations above are posture measurements taken during this session, not a "
        "medical diagnosis. Consult a physiotherapist or physician for persistent pain or discomfort.",
        ss["Body"],
    ))

    # ---- Recommendations ----
    story.append(PageBreak())
    story.append(Paragraph("Recommendations", ss["Section"]))
    recs = [
        ("Stretching", "Do neck rolls, shoulder shrugs, and a seated spinal twist every 45-60 minutes."),
        ("Desk Posture", "Keep elbows at roughly 90°, wrists neutral, and screen top at eye level."),
        ("Monitor Height", "Top of the screen should be at or slightly below eye level, about an arm's length away."),
        ("Chair Adjustment", "Feet flat on the floor, knees near 90°, lower back supported by the chair or a cushion."),
        ("Break Reminder", "Stand up and move for 2-3 minutes every 30 minutes of seated work."),
        ("Hydration", "Keep a water bottle at the desk and aim for regular sips through the day."),
        ("Exercise", "Light daily activity (walking, stretching, or core strengthening) supports long-term posture."),
    ]
    rec_rows = [[Paragraph(f"<b>{title}</b>", ss["Body"]), Paragraph(text, ss["Body"])] for title, text in recs]
    rec_table = Table(rec_rows, colWidths=[38*mm, 138*mm])
    rec_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(rec_table)
    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#E2E8F0"), thickness=0.75))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        f"Generated by PostureGuard on {datetime.now().strftime('%d %b %Y, %I:%M %p')}. "
        "This report is generated locally from session data only; no video or images were stored.",
        ss["Center"],
    ))

    doc.build(story)
    return buf.getvalue()

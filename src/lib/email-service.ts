import nodemailer from "nodemailer";

type NotificationType =
  | "confirmed"
  | "rescheduled"
  | "cancelled";

interface MeetingNotification {
  type: NotificationType;
  email: string;
  title: string;
  start: string;
  end: string;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "full",
    timeZone: "Asia/Colombo",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Colombo",
  }).format(new Date(value));
}

export async function sendMeetingNotification(
  meeting: MeetingNotification
): Promise<boolean> {
  try {
    const email = process.env.SMTP_EMAIL;
    const password = process.env.SMTP_APP_PASSWORD;

    if (!email || !password) {
      throw new Error("SMTP credentials missing");
    }

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,

      auth: {
        user: email,
        pass: password.replace(/\s/g, ""),
      },

      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    const messages = {
      confirmed: {
        heading: "Your meeting is confirmed!",
        subject: "Meeting Booking Confirmed",
        description: "Your meeting room reservation has been successfully created.",
        color: "#15803d",
      },

      rescheduled: {
        heading: "Your meeting has been rescheduled",
        subject: "Meeting Schedule Updated",
        description: "Your reservation has been updated successfully.",
        color: "#7c3aed",
      },

      cancelled: {
        heading: "Your meeting has been cancelled",
        subject: "Meeting Booking Cancelled",
        description: "Your reservation has been cancelled and the room has been released.",
        color: "#dc2626",
      },
    };

    const content = messages[meeting.type];

    const title = escapeHtml(meeting.title);
    const date = formatDate(meeting.start);
    const start = formatTime(meeting.start);
    const end = formatTime(meeting.end);

    const html = `
      <div style="background:#f0edf8;padding:24px;font-family:Arial,sans-serif;color:#29243a;">

        <div style="max-width:600px;margin:auto;background:#ffffff;border-radius:24px;padding:32px;">

          <p style="font-size:24px;font-weight:bold;color:#7865ba;">
            MeetSpace
          </p>

          <p style="font-size:13px;color:#64748b;">
            Meeting Room Management
          </p>

          <hr style="border:0;border-top:1px solid #e9e4f2;margin:24px 0;" />

          <h1 style="font-family:Georgia,serif;font-size:28px;">
            ${content.heading}
          </h1>

          <p style="font-size:14px;line-height:1.7;color:#64748b;">
            ${content.description}
          </p>

          <div style="background:#f4f1fc;border-radius:18px;padding:24px;margin:24px 0;">

            <h2 style="font-family:Georgia,serif;font-size:22px;color:#514074;">
              ${title}
            </h2>

            <p><strong>Room:</strong> Main Meeting Room</p>

            <p><strong>Location:</strong> 2nd Ground Floor</p>

            <p><strong>Date:</strong> ${date}</p>

            <p><strong>Time:</strong> ${start} - ${end}</p>

            <p><strong>Time zone:</strong> Sri Lanka (GMT+05:30)</p>

          </div>

          <p style="color:${content.color};font-weight:600;">
            ${content.subject}
          </p>

          <hr style="border:0;border-top:1px solid #e9e4f2;margin:24px 0;" />

          <p style="font-size:12px;color:#94a3b8;">
            This is an automated notification from MeetSpace.
          </p>

        </div>
      </div>
    `;

    const result = await transporter.sendMail({
      from: `"MeetSpace" <${email}>`,
      to: meeting.email,
      subject: `${content.subject} | MeetSpace`,
      html,

      text: [
        content.heading,
        content.description,
        "",
        `Meeting: ${meeting.title}`,
        "Room: Main Meeting Room",
        "Location: 2nd Ground Floor",
        `Date: ${date}`,
        `Time: ${start} - ${end}`,
        "Time zone: Sri Lanka (GMT+05:30)",
      ].join("\n"),
    });

    const accepted = result.accepted.length > 0;

    console.log(
      accepted
        ? `MeetSpace notification accepted: ${meeting.type}`
        : "MeetSpace notification not accepted"
    );

    return accepted;

  } catch {
    console.error("MeetSpace email notification failed");
    return false;
  }
}

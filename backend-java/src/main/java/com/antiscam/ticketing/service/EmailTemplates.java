package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.Event;
import org.springframework.web.util.HtmlUtils;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Kaigi-styled transactional email HTML (inline styles only, email-client safe).
 * Mirrors the app's design tokens: #FFFFFF surface, #131517 ink, #737577 muted,
 * #EBECED hairlines and the pastel COVERS poster palette.
 */
public final class EmailTemplates {

    private EmailTemplates() {}

    public static final String[][] COVERS = {
            {"#ECE7FF", "#C3B4F7"}, {"#E1F5EC", "#A9DEC6"}, {"#FFEADB", "#F8C7A3"}, {"#E3EEFF", "#B3CDF6"},
            {"#FFF5D1", "#F2DC8A"}, {"#FDE6EE", "#F3B5CA"}, {"#EAF0E3", "#C2D4AE"}, {"#F1EFEA", "#D8D3C8"}
    };

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE, d MMMM", Locale.ENGLISH);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);

    public static String esc(String s) { return s == null ? "" : HtmlUtils.htmlEscape(s); }

    public static String when(Event e) {
        return DAY.format(e.getStartTime().atZoneSameInstant(IST)) + " · "
                + TIME.format(e.getStartTime().atZoneSameInstant(IST)) + " – "
                + TIME.format(e.getEndTime().atZoneSameInstant(IST)) + " IST";
    }

    public static String row(String label, String valueHtml) {
        return "<tr><td style=\"padding:10px 0;border-top:1px solid #EBECED;color:#737577;font-size:13px;width:110px;vertical-align:top\">"
                + esc(label) + "</td><td style=\"padding:10px 0;border-top:1px solid #EBECED;color:#131517;font-size:14px;font-weight:600\">"
                + valueHtml + "</td></tr>";
    }

    public static String button(String label, String url, boolean dark) {
        String bg = dark ? "#333537" : "#F4F5F6";
        String fg = dark ? "#FFFFFF" : "#131517";
        return "<a href=\"" + esc(url) + "\" style=\"display:inline-block;margin:6px 8px 0 0;padding:12px 18px;border-radius:10px;background:"
                + bg + ";color:" + fg + ";font-size:14px;font-weight:600;text-decoration:none\">" + esc(label) + "</a>";
    }

    /**
     * @param eyebrow   small badge text, e.g. "You're going"
     * @param heading   main heading
     * @param intro     plain-text intro paragraph
     * @param event     event (poster + details)
     * @param extraRows additional table rows (already HTML, use {@link #row})
     * @param buttons   button HTML (use {@link #button})
     * @param footnote  plain-text footnote
     */
    public static String eventEmail(String eyebrow, String heading, String intro, Event event,
                                    String extraRows, String buttons, String footnote) {
        int idx = event.getCoverIndex() == null ? 0 : Math.floorMod(event.getCoverIndex(), COVERS.length);
        String[] cv = COVERS[idx];
        String place = event.getVenueName() + ", " + event.getVenueAddress();
        return "<!DOCTYPE html><html><body style=\"margin:0;background:#F4F5F6;font-family:Inter,-apple-system,'Segoe UI',Roboto,sans-serif;color:#131517\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#F4F5F6;padding:28px 12px\"><tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:520px;background:#FFFFFF;border-radius:16px;border:1px solid #EBECED;overflow:hidden\">"
                + "<tr><td style=\"padding:22px 24px 0\"><span style=\"font-weight:800;font-size:20px;letter-spacing:-.04em\">veritix</span></td></tr>"
                + "<tr><td style=\"padding:18px 24px 0\"><div style=\"position:relative;border-radius:14px;background:" + cv[0]
                + ";padding:26px 22px 22px;overflow:hidden\"><div style=\"width:84px;height:84px;border-radius:50%;background:" + cv[1]
                + ";float:right;margin:-40px -40px 0 0\"></div><div style=\"clear:both;font-weight:800;font-size:28px;line-height:1;letter-spacing:-.05em;text-transform:uppercase;color:#131517\">"
                + esc(event.getTitle()) + "</div></div></td></tr>"
                + "<tr><td style=\"padding:22px 24px 4px\">"
                + (eyebrow == null ? "" : "<span style=\"display:inline-block;padding:4px 8px;border-radius:6px;background:#E7F6EC;color:#157A3B;font-size:12px;font-weight:600\">" + esc(eyebrow) + "</span>")
                + "<h1 style=\"margin:12px 0 6px;font-size:22px;line-height:28px;letter-spacing:-.02em\">" + esc(heading) + "</h1>"
                + "<p style=\"margin:0;color:#737577;font-size:15px;line-height:21px\">" + esc(intro) + "</p></td></tr>"
                + "<tr><td style=\"padding:12px 24px 0\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">"
                + row("When", esc(when(event)))
                + row("Where", esc(place))
                + (extraRows == null ? "" : extraRows)
                + "</table></td></tr>"
                + "<tr><td style=\"padding:16px 24px 8px\">" + (buttons == null ? "" : buttons) + "</td></tr>"
                + "<tr><td style=\"padding:14px 24px 24px;color:#737577;font-size:12px;line-height:17px\">"
                + "<div style=\"padding:10px 12px;border-radius:10px;background:#F4F5F6\">Escrow protected: paid ticket money stays locked until 12 hours after the event ends. If the venue turns out to be fake, you can report it from your ticket.</div>"
                + (footnote == null ? "" : "<p style=\"margin:12px 0 0\">" + esc(footnote) + "</p>")
                + "</td></tr></table></td></tr></table></body></html>";
    }

    /** Simple message (announcements without an event context). */
    public static String simpleEmail(String heading, String bodyText, String buttonsHtml) {
        return "<!DOCTYPE html><html><body style=\"margin:0;background:#F4F5F6;font-family:Inter,-apple-system,'Segoe UI',Roboto,sans-serif;color:#131517\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"padding:28px 12px\"><tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:520px;background:#FFFFFF;border-radius:16px;border:1px solid #EBECED\">"
                + "<tr><td style=\"padding:22px 24px\"><span style=\"font-weight:800;font-size:20px;letter-spacing:-.04em\">veritix</span>"
                + "<h1 style=\"margin:18px 0 8px;font-size:22px;line-height:28px;letter-spacing:-.02em\">" + esc(heading) + "</h1>"
                + "<p style=\"margin:0;color:#3C3E40;font-size:15px;line-height:22px;white-space:pre-line\">" + esc(bodyText) + "</p>"
                + "<div style=\"margin-top:16px\">" + (buttonsHtml == null ? "" : buttonsHtml) + "</div>"
                + "</td></tr></table></td></tr></table></body></html>";
    }
}

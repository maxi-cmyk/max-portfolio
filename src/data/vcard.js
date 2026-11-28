// A contact card (.vcf) from facts that are already public on the site. No
// phone number: that stays out until it is supplied.
export function buildVCard() {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:Leong;Max;;;",
    "FN:Max Leong",
    "TITLE:SMU CS student",
    "EMAIL;TYPE=INTERNET:maxleong32@gmail.com",
    "URL:https://nfc-portfolio-card.vercel.app",
    "URL;TYPE=GitHub:https://github.com/maxi-cmyk",
    "URL;TYPE=LinkedIn:https://www.linkedin.com/in/maxleongruisheng",
    "NOTE:SMU CS student building at the intersection of low-level logic\\, hardware\\, cybersecurity\\, and applied AI.",
    "END:VCARD",
  ];
  return `${lines.join("\r\n")}\r\n`;
}

// Pray For Me settings. Edit here only.
window.WALL_CONFIG = {
  // Stripe Payment Link. Empty = button shows "Opens soon".
  paymentLink: "",
  // Custom field key on the Payment Link (must match Stripe).
  fields: { requestid: "requestid" },
  // Where approved requests live (written by the sync job on main).
  dataUrl: "https://raw.githubusercontent.com/SimpBros/pray-for-me/main/requests.json",
  fallbackDataUrl: "requests.json",
  siteUrl: "https://simpbros.github.io/pray-for-me/",
  issueUrl: "https://github.com/SimpBros/pray-for-me/issues/new?template=prayer-request.md",
  contact: "",
  maxName: 30,
  maxRequest: 160,
  maxQty: 25,
  verse: {
    ref: "Philippians 4:6",
    text: "Be anxious for nothing, but in everything, by prayer and petition, with thanksgiving, present your requests to God.",
    trans: "BSB"
  }
};

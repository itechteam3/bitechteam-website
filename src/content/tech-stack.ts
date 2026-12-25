// Tools shown in the "Tools we build with" strip. ONLY tools we verifiably use
// in our own projects; edit this list as the stack changes. Text labels only
// (no third-party logo files). Evidence (Dec 2026):
//   React, Vite, TypeScript, Tailwind CSS, Socket.IO  BiManage frontend package.json
//   Node.js, Express, MongoDB (mongoose), Cloudinary, Socket.IO  bimanage-backend package.json
//   Paystack  bimanage-backend src/utils/paystack.js (payments + webhooks)
//   Render  bimanage-backend DEPLOYMENT.md (bimanage-backend.onrender.com)
//   Vercel  BiManage vercel.json and this website (vercel.json)
//   Astro, TypeScript, Tailwind CSS, MongoDB  this website's package.json
export const TECH_STACK = [
  "React",
  "TypeScript",
  "Node.js",
  "Express",
  "MongoDB",
  "Tailwind CSS",
  "Astro",
  "Vite",
  "Vercel",
  "Render",
  "Cloudinary",
  "Paystack",
  "Socket.IO",
] as const;

/** The rotating word in the home hero line "We build …" (user's wording). */
export const TYPING_WORDS = ["software", "websites", "AI tools", "products"];

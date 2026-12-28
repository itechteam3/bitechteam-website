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

/** The home hero line "We help you …": the prefix, the rotating words (user's wording,
 *  business-development positioning; CAC registration is partner-coordinated, as the
 *  page explains) and the one static sentence screen readers get instead. */
export const TYPING_PREFIX = "We help you";
export const TYPING_WORDS = [
  "start a business",
  "register with CAC",
  "build your brand",
  "get online",
  "build websites and apps",
  "manage your business",
  "grow with AI and data",
];
export const TYPING_SENTENCE = "We help you start, build and grow your business.";

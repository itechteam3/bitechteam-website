// Real BiManage screenshots (demo workspace data), copied from the BiManage
// landing page assets: itechteam3/bimanage-frontend src/assets/landing/screens/.
export type Screen = { src: string; srcset: string; alt: string; width: number; height: number };

const desktop = (name: string, alt: string): Screen => ({
  src: `/images/bimanage/${name}-desktop-1200.webp`,
  srcset: `/images/bimanage/${name}-desktop-640.webp 640w, /images/bimanage/${name}-desktop-1200.webp 1200w`,
  alt,
  width: 1200,
  height: 750,
});
const phone = (name: string, alt: string): Screen => ({
  src: `/images/bimanage/${name}-phone-600.webp`,
  srcset: `/images/bimanage/${name}-phone-300.webp 300w, /images/bimanage/${name}-phone-600.webp 600w`,
  alt,
  width: 600,
  height: 1219,
});

export const DESKTOP_SCREENS: Screen[] = [
  desktop("dashboard", "BiManage combined business dashboard with revenue, orders and channels (demo data)"),
  desktop("inventory", "BiManage inventory overview with stock value and low-stock alerts (demo data)"),
  desktop("reports", "BiManage analytics and reports with revenue, orders and average order (demo data)"),
];

export const PHONE_SCREENS: Screen[] = [
  phone("dashboard", "BiManage business dashboard on a phone (demo data)"),
  phone("inventory", "BiManage inventory overview on a phone (demo data)"),
];

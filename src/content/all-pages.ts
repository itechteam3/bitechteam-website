// Loads every module that registers a page (definePage), so COMMITTED_PAGES is
// complete. Used by the spec generator/test and the admin's export script.
import "./home";
import "./services";
import "./company";
import "./products";
import "./forms";
import "./work";
export { COMMITTED_PAGES } from "./pages";
export { BIMANAGE_PAGE, COMMITTED_PRODUCTS } from "./product-pages";
export { COMMITTED_SETTINGS } from "./settings";
export { COMMITTED_SEO } from "../config/site";

/** Pages every build has (redirect targets the admin can offer without knowing the build). */
export const ALWAYS_BUILT = ["/", "/about", "/services", "/packages", "/products", "/contact", "/contact/thanks", "/careers", "/faq", "/privacy", "/terms", "/start-a-business", "/start-a-business/thanks", "/review", "/review/thanks"];

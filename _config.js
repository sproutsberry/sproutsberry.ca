import lume from "lume/mod.ts"
import googleFontsPlugin from "lume/plugins/google_fonts.ts"
import faviconPlugin from "lume/plugins/favicon.ts"
import iconsPlugin from "lume/plugins/icons.ts"
import datePlugin from "lume/plugins/date.ts"
import sassPlugin from "lume/plugins/sass.ts"
import esbuildPlugin from "lume/plugins/esbuild.ts"
import inlinePlugin from "lume/plugins/inline.ts"
import resolveUrlsPlugin from "lume/plugins/resolve_urls.ts"
import lightningCSSPlugin from "lume/plugins/lightningcss.ts"
import minifyHTMLPlugin from "lume/plugins/minify_html.ts"
import cooklangLocalPlugin from "./plugins/cooklang.js"
import caseLocalPlugin from "./plugins/case.js"

const mode = Deno.env.get("MODE")

const site = lume({
	src: "./src",
	cssFile: "bundle.css",
	jsFile: "bundle.js",
})

site.use(googleFontsPlugin({
	fonts: {
		display: "https://fonts.google.com/share?selection.family=Schoolbell",
		text: "https://fonts.google.com/share?selection.family=Comic+Neue:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700",
	},
}))
site.use(faviconPlugin({ input: "assets/favicon.svg" }))
site.use(iconsPlugin())
site.use(datePlugin())
site.use(sassPlugin())
site.use(caseLocalPlugin())
site.use(cooklangLocalPlugin({ layout: "recipe.vto" }))
site.use(esbuildPlugin())
site.use(inlinePlugin())
site.use(resolveUrlsPlugin())
if (mode.toLowerCase() === "prod") {
	site.use(lightningCSSPlugin())
	site.use(minifyHTMLPlugin({
		options: { minify_js: true, minify_css: true },
	}))
}

site.filter("urlResolve", (base, url) => new URL(url, base).href)

site.add("style/style.scss", "style.css")
site.add("assets")

// TODO: Figure out how to add these from the project itself
site.add("projects/fur-finder/script.js")
site.add("projects/fur-finder/style.scss")

export default site
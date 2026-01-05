import process from "node:process"
import { HtmlBasePlugin, RenderPlugin } from "@11ty/eleventy"
import { VentoPlugin } from "eleventy-plugin-vento"
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img"
import eleventyIconsPlugin from 'eleventy-plugin-icons'
import moment from "moment"
import { titleCase } from "title-case"
import localSassPlugin from "./plugins/sass.js"
import localCooklangPlugin from "./plugins/cooklang.js"
import localYAMLPlugin from "./plugins/yaml.js"
import localESBuildPlugin from "./plugins/esbuild.js"
import localMinifyPlugin from "./plugins/minify.js"
import localDomainPlugin from "./plugins/domain.js"

const mode = process.env.MODE
const minify = mode === "build"

export default function(eleventyConfig) {
	eleventyConfig.setInputDirectory("src")
	eleventyConfig.setLayoutsDirectory("_includes/layout")
	eleventyConfig.setDataDirectory("_data")
	eleventyConfig.setHtmlTemplateEngine("vto")
	eleventyConfig.setMarkdownTemplateEngine("vto")

	// Local Plugins
	eleventyConfig.addPlugin(localSassPlugin, { filterNames: [ "style" ] })
	eleventyConfig.addPlugin(localESBuildPlugin, { filterNames: [ "script" ], minify })
	eleventyConfig.addPlugin(localCooklangPlugin, { layout: "recipe" })
	eleventyConfig.addPlugin(localYAMLPlugin)
	eleventyConfig.addPlugin(localDomainPlugin, { domains: [ "sproutsberry.ca" ] })
	if (minify) eleventyConfig.addPlugin(localMinifyPlugin)

	// Plugins
	eleventyConfig.addPlugin(HtmlBasePlugin)
	eleventyConfig.addPlugin(RenderPlugin)
	eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
		formats: [ "auto" ],
	})
	eleventyConfig.addPlugin(eleventyIconsPlugin, {
		icon: {
			class: (name, source) => `icon icon-${name} icon-source-${source}`,
			attributes: {
				"aria-hidden": "true",
			},
		},
		sources: [
			{ name: "logo", path: "node_modules/simple-icons/icons" },
			{ name: "lucide", path: "node_modules/lucide-static/icons" },
		],
	})
	eleventyConfig.addPlugin(VentoPlugin, { autotrim: true })

	// Static
	eleventyConfig.addPassthroughCopy({ "src/assets": "assets" })

	// Fonts
	;[
		"@fontsource/schoolbell",
		"@fontsource/comic-neue",
	].forEach(font => {
		const source = `node_modules/${font}/files`
		const destination = "style/files" // fontsource CSS files link to ./files, so we need to make sure it's there
		eleventyConfig.addPassthroughCopy({ [source]: destination })
	});

	// Shortcodes
	eleventyConfig.addShortcode("log", console.log)

	// Filters
	eleventyConfig.addFilter("prettyDateTime", date => moment(date).format("MMMM Do, YYYY @ h:mm:ss A"))
	eleventyConfig.addFilter("prettyDate", date => moment(date).format("MMMM Do, YYYY"))
	eleventyConfig.addFilter("prettyTime", date => moment(date).format("h:mm:ss A"))
	eleventyConfig.addFilter("isoDate", date => date.toISOString())
	eleventyConfig.addFilter("startsWith", (string, value) => string.startsWith(value))
	eleventyConfig.addFilter("titleCase", titleCase)
	eleventyConfig.addFilter("log", console.log)
}
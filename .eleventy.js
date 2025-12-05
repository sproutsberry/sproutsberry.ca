const sass = require("sass")
const path = require("node:path")

module.exports = (eleventyConfig) => {
	eleventyConfig.setInputDirectory("src")
	eleventyConfig.setLayoutsDirectory("layout")
	eleventyConfig.setDataDirectory("data")

	// Sass
	eleventyConfig.addTemplateFormats("scss");
	eleventyConfig.addExtension("scss", {
		outputFileExtension: "css",
		compile: async function(inputContent, inputPath) {
			const parsed = path.parse(inputPath)
			if (parsed.name !== "main") return

			const result = sass.compileString(inputContent, {
				loadPaths: [ parsed.dir || ".", "node_modules" ],
				sourceMap: false,
			})

			this.addDependencies(inputPath, result.loadedUrls)

			return async () => {
				return result.css
			}
		}
	})

	// Assets
	eleventyConfig.addPassthroughCopy({ "src/assets": "assets" })

	// Fonts
	;[ "schoolbell", "comic-neue" ].forEach(font => {
		const source = `node_modules/@fontsource/${font}/files`
		const destination = "style/files" // fontsource CSS files are made to be bundled

		eleventyConfig.addPassthroughCopy({ [source]: destination })
	});
}
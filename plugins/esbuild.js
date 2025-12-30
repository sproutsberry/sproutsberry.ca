import * as esbuild from "esbuild"
import path from "node:path"
import process from "node:process"

export default function(eleventyConfig, pluginOptions) {
	eleventyConfig.addTemplateFormats("js");
	eleventyConfig.addExtension("js", {
		outputFileExtension: "js",
		compile: async function(inputContent, inputPath) {
			const parsed = path.parse(inputPath)
			if (!pluginOptions.filterNames.includes(parsed.name)) return

			const build = await esbuild.build({
				format: "esm",
				write: false,
				bundle: true,
				metafile: true,
				minify: pluginOptions.minify,
				stdin: {
					contents: inputContent,
					sourcefile: parsed.base,
					resolveDir: parsed.dir,
					loader: "ts",
				},
			})

			this.addDependencies(Object.keys(build.metafile.inputs).map(input => path.resolve(process.cwd(), input)))

			return async () => {
				return build.outputFiles[0].text
			}
		}
	})
}
import yaml from "js-yaml"
import { promises as fs } from "node:fs"

export default function(eleventyConfig) {
	eleventyConfig.addTemplateFormats("yaml")
	eleventyConfig.addExtension("yaml", {
		getData: async function(inputPath) {
			const content = await fs.readFile(inputPath, "utf-8")
			return yaml.load(content)
		},
		compile: async (inputContent) => {
			return async () => inputContent
		},
	})
}
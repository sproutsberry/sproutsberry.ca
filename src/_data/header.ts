type Item = {
	name: string,
	path: string,
	exact?: boolean,
}

export default [
	{ name: "projects", path: "/projects" },
	{ name: "recipes", path: "/recipes" },
	{ name: "garden", path: "/garden", special: true },
] as Item[]
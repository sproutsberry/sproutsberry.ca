type Item = {
	name: string,
	path: string,
	exact?: boolean,
}

export default [
	{ name: "home", path: "/", exact: true },
	{ name: "projects", path: "/projects" },
	{ name: "garden", path: "/garden" },
] as Item[]
type Item = {
	name: string,
	path: string,
	exact?: boolean,
}

export default [
	{ name: "home", path: "/", exact: true },
	{ name: "blog", path: "/blog" },
	{ name: "projects", path: "/projects" },
	{ name: "tools", path: "/tools" },
] as Item[]
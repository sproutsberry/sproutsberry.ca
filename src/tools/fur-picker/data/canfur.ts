export default {
	id: "canfur",
	name: "CanFur",
	country: "CA",
	url: "https://www.canfur.ca",
	default: true,
	data: {
		url: "https://www.canfur.ca/product-page",
		children: [
			{
				name: "Beaver",
				pile: 20,
				weight: 750,
				children: [
					{ name: "White", hex: "#f0f0f0", url: "/white-beaver" },
					{ name: "Black", hex: "#0a0a0a", url: "/black-beaver" },
					{ name: "Poison Apple", hex: "#00c543", url: "/poisonapple" },
				],
			},
			{
				name: "Teddy Fox",
				pile: 40,
				weight: 875,
				children: [
					{ name: "Glacier", hex: "#6088ae", url: "/glacier" },
					{ name: "Cotton Candy", hex: "#1bc4db", url: "/cottoncandy" },
					{ name: "Peach", hex: "#d9573d", url: "/peach" },
					{ name: "Flamingo", hex: "#fa79ad", url: "/flamingo" },
					{ name: "Bumblebee", hex: "#ceb632", url: "/bumblebee" },
					{ name: "Sunset", hex: "#dd7d0a", url: "/sunset" },
					{ name: "Brilliant Umber", hex: "#e23d19", url: "/brilliant-umber" },
					{ name: "Malachite", hex: "#01bab0", url: "/malachite" },
					{ name: "Electric Purple", hex: "#9d4ee8", url: "/electric-purple" },
					{ name: "Midnight", hex: "#030244", url: "/midnight" },
				],
			},
		],
	},
}
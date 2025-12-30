import * as oklab from "oklab.ts/dist/esm"
import { createSlice, configureStore } from "@reduxjs/toolkit"
import data from "./data"

const RESULT_COUNT = 4

// State

const slice = createSlice({
	name: "options",
	initialState: {
		color: { hue: 0, saturation: 0.5, value: 0.5 },
		pile: "",
		suppliers: Object.fromEntries(data.map(supplier => [ supplier.id, true ])),
	},
	reducers: {
		setColor(state, { payload: color }) { state.color = { ...state.color, ...color } },
		setPile(state, { payload: pile }) { state.pile = pile },
		setSupplier(state, { payload: { id, enabled } }) { state.suppliers[id] = enabled },
	},
})

const store = configureStore({ reducer: slice.reducer })

// Helpers

function HSVtoRGB(h, s, v) {
	if (arguments.length === 1) s = h.s, v = h.v, h = h.h

	const i = Math.floor(h * 6)
	const f = h * 6 - i
	const p = v * (1 - s)
	const q = v * (1 - f * s)
	const t = v * (1 - (1 - f) * s)

	switch (i % 6) {
		case 0: return { r: v*255, g: t*255, b: p*255 }
		case 1: return { r: q*255, g: v*255, b: p*255 }
		case 2: return { r: p*255, g: v*255, b: t*255 }
		case 3: return { r: p*255, g: q*255, b: v*255 }
		case 4: return { r: t*255, g: p*255, b: v*255 }
		case 5: return { r: v*255, g: p*255, b: q*255 }
	}
}

function deltaOklab(a, b) {
	const dL = a.L - b.L
	const da = a.a - b.a
	const db = a.b - b.b
	return Math.sqrt(dL*dL + da*da + db*db)
}

function getFlagEmoji(countryCode) {
	const codePoints = countryCode.toUpperCase().split("").map(char =>  127397 + char.charCodeAt())
	return String.fromCodePoint(...codePoints)
}

function createNode(html) {
	const template = document.createElement("template")
	template.innerHTML = html
	return template.content.firstElementChild
}

// Results

const maxDelta = deltaOklab(
	{ L: oklab.range.L.min, a: oklab.range.a.min, b: oklab.range.b.min },
	{ L: oklab.range.L.max, a: oklab.range.a.max, b: oklab.range.b.max }
)

const resultsElement = document.getElementById("results")

const products = []
for (const supplier of data) {
	for (const product of supplier.products) {
		const rgb = oklab.hex_to_rgb(product.color)
		products.push({
			supplier,
			product,
			rgb,
			oklab: oklab.rgb_to_oklab(rgb),
		})
	}
}

function getPileName(pile) {
	if (!pile) return "unknown"
	if (pile < 5) return "minky" // <0.25in
	if (pile < 25) return "teddy" // 0.25in-1in
	if (pile < 50) return "shag" // 1in-2in
	return "fox" // 2in+
}

store.subscribe(() => {
	const { color: { hue, saturation, value }, pile, suppliers } = store.getState()
	const colorOklab = oklab.rgb_to_oklab(HSVtoRGB(hue, saturation, value))

	const results = []
	for (const entry of products) {
		if (!suppliers[entry.supplier.id]) continue
		if (pile && pile !== getPileName(entry.product.pile)) continue

		results.push({
			entry: entry,
			delta: deltaOklab(entry.oklab, colorOklab) / maxDelta,
		})
	}

	const sortedResults = []
	while (sortedResults.length < RESULT_COUNT && results.length > 0) {
		let bestResult
		let bestResultIndex

		for (let index = 0; index < results.length; index++) {
			const result = results[index]
			if (!bestResult || result.delta < bestResult.delta) {
				bestResult = result
				bestResultIndex = index
			}
		}

		sortedResults.push(bestResult)
		results.splice(bestResultIndex, 1)
	}

	resultsElement.innerHTML = ""
	for (const { entry: { supplier, product }, delta } of sortedResults) {
		resultsElement.appendChild(createNode(`
			<div class="result" style="border: 2px solid ${product.color}; background: ${product.color}20">
				<span class="result-product">
					<a href="${product.url}" target="_blank">${product.name}</a>
					by
					<a href="${supplier.url}" target="_blank">${supplier.name}</a>
					${getFlagEmoji(supplier.country)}
				</span>
				<div class="result-data">
					<span>Pile <b>${product.pile}mm</b></span>
					${product.pantone ? `<span>Pantone <b>${product.pantone}</b></span>` : ""}
				</div>
				<span class="result-match">${Math.round((1 - delta)*100)}% match</span>
			</div>
		`))
	}
})

// Color Picker

const saturationValueElement = document.getElementById("saturation-value")
const saturationValueHandleElement = saturationValueElement.querySelector(".handle")
const hueElement = document.getElementById("hue")
const hueHandleElement = hueElement.querySelector(".handle")

store.subscribe(() => {
	const { color: { hue, saturation, value } } = store.getState()

	const { r, g, b } = HSVtoRGB(hue, 1, 1)
	saturationValueElement.style.background = `
		linear-gradient(to bottom, transparent, black),
		linear-gradient(to right, transparent, rgb(${r}, ${g}, ${b})),
		white
	`

	saturationValueHandleElement.style.left = saturation*100 + "%"
	saturationValueHandleElement.style.top = (1-value)*100 + "%"
	hueHandleElement.style.left = "50%"
	hueHandleElement.style.top = hue*100 + "%"
})

saturationValueElement.addEventListener("mousedown", (event) => {
	const rect = event.target.getBoundingClientRect()
	const saturation = event.offsetX / rect.width
	const value = 1 - event.offsetY / rect.height
	store.dispatch(slice.actions.setColor({ saturation, value }))
})
hueElement.addEventListener("mousedown", (event) => {
	const rect = event.target.getBoundingClientRect()
	const hue = event.offsetY / rect.height
	store.dispatch(slice.actions.setColor({ hue }))
})

// Options

const pileElement = document.getElementById("pile")
pileElement.addEventListener("change", () => {
	store.dispatch(slice.actions.setPile(pileElement.value))
})

// Suppliers

const suppliersElement = document.getElementById("suppliers")

for (const supplier of data) {
	const { id } = supplier

	const node = createNode(`
		<div>
			<input type="checkbox" id="${id}">
			<label for="${id}">${supplier.name} ${getFlagEmoji(supplier.country)}</label>
		</div>
	`)

	const inputElement = node.querySelector("input")
	inputElement.checked = supplier.enabled
	inputElement.addEventListener("change", () => {
		store.dispatch(slice.actions.setSupplier({ id, enabled: inputElement.checked }))
	})

	suppliersElement.appendChild(node)
}

// Init

store.dispatch(slice.actions.setColor({}))
import * as oklab from "oklab.ts/dist/esm"
import { createSlice, configureStore } from "@reduxjs/toolkit"
import data from "./data"

const RESULT_COUNT = 4

// State

const slice = createSlice({
	name: "options",
	initialState: {
		hsv: { hue: 0, saturation: 0.5, value: 0.5 },
		pile: { min: 0, max: 100 },
		suppliers: Object.fromEntries(data.map(supplier => [ supplier.id, !supplier.disabled ])),
	},
	reducers: {
		setHSV(state, { payload: hsv }) { state.hsv = { ...state.hsv, ...hsv } },
		setPile(state, { payload: pile }) { state.pile = { ...state.pile, ...pile } },
		setSuppliers(state, { payload: suppliers }) { state.suppliers = { ...state.suppliers, ...suppliers } },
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

const maxOklabDelta = deltaOklab(
	{ L: oklab.range.L.min, a: oklab.range.a.min, b: oklab.range.b.min },
	{ L: oklab.range.L.max, a: oklab.range.a.max, b: oklab.range.b.max }
)

function getPileName(pile) {
	if (pile <= 5) return "minky" // <0.25in
	if (pile <= 25) return "teddy" // 0.25in-1in
	if (pile <= 50) return "shag" // 1in-2in
	return "fox" // 2in+
}

const computedCache = data.map(supplier => {
	return {
		data: supplier,
		products: supplier.products.map(product => {
			return {
				data: product,
				colors: product.colors.map(color => {
					const rgb = oklab.hex_to_rgb(color.hex)

					return {
						rgb,
						oklab: oklab.rgb_to_oklab(rgb),
						data: color,
					}
				}),
			}
		}),
	}
})

const resultsElement = document.getElementById("results")
store.subscribe(() => {
	const { hsv: { hue, saturation, value }, pile, suppliers } = store.getState()
	const currentOklab = oklab.rgb_to_oklab(HSVtoRGB(hue, saturation, value))

	const filterResults = []
	for (const { data: supplier, products } of computedCache) {
		if (!suppliers[supplier.id]) continue

		for (const { data: product, colors } of products) {
			if (product.pile < pile.min || product.pile > pile.max) continue

			for (const { data: color, oklab: colorOklab } of colors) {
				filterResults.push({
					supplier, product, color,
					delta: deltaOklab(colorOklab, currentOklab),
				})
			}
		}
	}

	const displayResults = []
	while (displayResults.length < RESULT_COUNT && filterResults.length > 0) {
		let bestResult
		let bestResultIndex

		for (let index = 0; index < filterResults.length; index++) {
			const result = filterResults[index]
			if (!bestResult || result.delta < bestResult.delta) {
				bestResult = result
				bestResultIndex = index
			}
		}

		displayResults.push(bestResult)
		filterResults.splice(bestResultIndex, 1)
	}

	resultsElement.innerHTML = ""
	for (const { supplier, product, color, delta } of displayResults) {
		const fields = [
			product.pile + "mm",
		]
		if (product.weight) fields.push(product.weight + "gsm")
		if (color.uv) fields.push("UV")
		if (color.pantone) fields.push("Pantone")

		resultsElement.appendChild(createNode(`
			<div class="result" style="--color: ${color.hex}">
				<span class="result-product">
					<a href="${color.url ?? product.url ?? supplier.url}" target="_blank">${color.name}${ product.name ? " " + product.name : "" }</a>
					<span class="result-product-supplier">${supplier.name} ${getFlagEmoji(supplier.country)}</span>
				</span>
				<div class="result-data">
					${fields.map(text => `<span class="field">${text}</span>`).join(`<span class="separator">•</span>`)}
				</div>
				<span class="result-match">${Math.round((1 - delta/maxOklabDelta)*100)}%</span>
			</div>
		`))
	}
})

// Color Picker

const colorPickerElement = document.getElementById("color-picker")
const saturationValueElement = document.getElementById("saturation-value")
const hueElement = document.getElementById("hue")

store.subscribe(() => {
	const { hsv: { hue, saturation, value } } = store.getState()
	colorPickerElement.style = `--hue: ${hue}; --saturation: ${saturation}; --value: ${value}`
})

saturationValueElement.addEventListener("mousedown", (event) => {
	const rect = event.target.getBoundingClientRect()
	const saturation = event.offsetX / rect.width
	const value = 1 - event.offsetY / rect.height
	store.dispatch(slice.actions.setHSV({ saturation, value }))
})
hueElement.addEventListener("mousedown", (event) => {
	const rect = event.target.getBoundingClientRect()
	const hue = event.offsetY / rect.height
	store.dispatch(slice.actions.setHSV({ hue }))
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
		store.dispatch(slice.actions.setSuppliers({ [id]: inputElement.checked }))
	})

	suppliersElement.appendChild(node)
}

// Init

store.dispatch(slice.actions.setHSV({}))
<script>
	import { parseOrderedList, moveOrderedItem } from '$lib/ordered-list.js';

	export let value = '[]';
	export let choices = [];
	export let disabled = false;
	export let label;
	export let id;
	export let onchange;
	// the texts of the home page, by key
	export let t;

	let selected = '';
	let items = [];
	let error = '';

	$: {
		try {
			items = parseOrderedList(value);
			error = '';
		} catch (err) {
			items = [];
			error = t('Tracker.Home.InvalidList', label, err.message);
		}
	}

	function update(next) {
		onchange(JSON.stringify(next));
	}

	function itemLabel(item) {
		return choices.find((choice) => choice.value === item)?.label || t('Tracker.Home.NotDetected', item);
	}
</script>

{#if error}
	<p role="alert">{error}</p>
{:else}
	<ol class="ordered-list" aria-label={label}>
		{#each items as item, index}
			<li>
				<div class="ordered-list-row">
					<span>{itemLabel(item)}</span>
					<div class="ordered-list-buttons">
						<button type="button" class="lumo-btn lumo-btn-secondary" aria-label={t('Tracker.Home.MoveUp', itemLabel(item))} disabled={disabled || index === 0} on:click={() => update(moveOrderedItem(items, index, -1))}>↑</button>
						<button type="button" class="lumo-btn lumo-btn-secondary" aria-label={t('Tracker.Home.MoveDown', itemLabel(item))} disabled={disabled || index === items.length - 1} on:click={() => update(moveOrderedItem(items, index, 1))}>↓</button>
						<button type="button" class="lumo-btn lumo-btn-secondary" aria-label={t('Tracker.Home.Remove', itemLabel(item))} disabled={disabled} on:click={() => update(items.filter((_, i) => i !== index))}>✕</button>
					</div>
				</div>
			</li>
		{/each}
	</ol>
	<div class="ordered-list-add">
		<select {id} aria-label={label} bind:value={selected} {disabled}>
			<option value="">{t('Tracker.Home.ChooseItem')}</option>
			{#each choices.filter((choice) => choice.value) as choice}
				<option value={choice.value}>{choice.label}</option>
			{/each}
		</select>
		<button type="button" class="lumo-btn lumo-btn-secondary" disabled={disabled || !selected} on:click={() => { update([...items, selected]); selected = ''; }}>{t('Add')}</button>
	</div>
{/if}

<style>
	.ordered-list { padding-left: 1.75rem; }
	.ordered-list li { padding: .25rem 0; }
	.ordered-list-row { display: flex; align-items: center; gap: .5rem; }
	.ordered-list-row span { min-width: 0; overflow-wrap: anywhere; }
	.ordered-list-buttons { display: inline-flex; flex-shrink: 0; gap: .25rem; margin-left: auto; }
	.ordered-list-add { display: flex; gap: .5rem; align-items: center; }
	.ordered-list-add select { min-width: 0; flex: 1; }
</style>

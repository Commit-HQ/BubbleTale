<script lang="ts">
	import { untrack } from 'svelte';
	import { flip } from 'svelte/animate';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { cloths, type Cover } from '#lib/studio/cover.ts';
	import { isTold, toldVoices } from '#lib/studio/stories.ts';
	import type { Size } from '#lib/studio/geometry.ts';
	import { tap } from '#lib/studio/sound.ts';
	import type { PageView } from '#lib/studio/studio.svelte.ts';

	// The story's pages in a row, in the order they're read: each its thumbnail and number, with a yellow
	// microphone once it's told, with how many characters talk where it's more than one, and a smile once it has a
	// mouth. The first is the front cover, on its board's colour, with a book instead of a number. A tap opens a
	// page; the last tile takes a new one.
	//
	// A page can be dragged to another place, as a picture can in BubbleCam's strip: at once with a mouse, and
	// after a finger has rested on it a moment, since a finger that moves at once scrolls the strip. The page
	// takes the place under the pointer as it goes, the others step aside, and the strip scrolls when the pointer
	// nears an end of it. A page put first becomes the cover.
	let {
		pages,
		index,
		live,
		shape,
		cover,
		t,
		movable = true,
		onselect,
		onnew,
		onmove,
		onmoved
	}: {
		pages: PageView[];
		/** The open page, and whether the camera is taking a new one instead. */
		index: number;
		live: boolean;
		shape: Size | undefined;
		cover: Cover | undefined;
		t: Messages['app']['studio'];
		/** Whether pages can be dragged to another place now. */
		movable?: boolean;
		onselect: (index: number) => void;
		onnew: () => void;
		/** Called as a dragged page takes another place, and once when it has been put down. */
		onmove?: (from: number, to: number) => void;
		onmoved?: () => void;
	} = $props();

	let list = $state<HTMLOListElement>();
	const ratio = $derived(shape ? `${shape.width} / ${shape.height}` : '4 / 3');

	// The open page stays in view, as does the new page's tile while the camera takes one.
	$effect(() => {
		void [index, pages.length, live];
		const item = list?.querySelector('[aria-current="true"]');
		if (!dragging) item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	});

	/** How long a finger rests on a page before it picks it up, and how far a pointer moves before it drags. */
	const rest = 350;
	const slop = 8;
	/** How near an end of the strip the pointer scrolls it, in pixels, and how fast at most, in pixels a frame. */
	const edge = 48;
	const pace = 12;

	/** The page being dragged. */
	let dragging = $state<string>();
	/** A press on a page, which becomes a drag or a tap. */
	let press: { id: string; x: number; y: number; touch: boolean } | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let scrolling = 0;
	let pointerX = 0;
	let changed = false;
	/** When a page was last put down: the click that follows isn't a tap on it. */
	let dropped = -Infinity;

	function down(event: PointerEvent, id: string) {
		if (!movable || pages.length < 2) return;
		if (!event.isPrimary || event.button !== 0) return;
		release();
		press = { id, x: event.clientX, y: event.clientY, touch: event.pointerType !== 'mouse' };
		pointerX = event.clientX;
		if (press.touch) timer = setTimeout(pick, rest);
		addEventListener('pointermove', move);
		addEventListener('pointerup', drop);
		addEventListener('pointercancel', drop);
	}

	function pick() {
		if (!press) return;
		dragging = press.id;
		changed = false;
		tap();
		scrolling = requestAnimationFrame(scroll);
	}

	function move(event: PointerEvent) {
		if (!press || !event.isPrimary) return;
		pointerX = event.clientX;
		if (!dragging) {
			if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < slop) return;
			// A finger that moves before it has rested is scrolling the strip.
			if (press.touch) return release();
			pick();
		}
		place();
	}

	/**
	 * Gives the dragged page the place under the pointer. Places are worked out from where the strip lays its
	 * pages out, which stays put while they slide to their new places.
	 */
	function place() {
		const first = list?.children[0] as HTMLElement | undefined;
		const second = list?.children[1] as HTMLElement | undefined;
		if (!list || !first || !second || !dragging) return;
		const from = pages.findIndex(({ page }) => page.id === dragging);
		if (from < 0) return release();
		const step = second.offsetLeft - first.offsetLeft;
		const gap = step - first.offsetWidth;
		const x = pointerX - list.getBoundingClientRect().left + list.scrollLeft;
		const slot = Math.floor((x - first.offsetLeft + gap / 2) / step);
		const to = Math.min(pages.length - 1, Math.max(0, slot));
		if (to === from) return;
		changed = true;
		onmove?.(from, to);
	}

	/** Scrolls the strip while the pointer is near one of its ends, so a page can go further than is in view. */
	function scroll() {
		scrolling = requestAnimationFrame(scroll);
		if (!list) return;
		const { left, right } = list.getBoundingClientRect();
		const past = Math.min(0, pointerX - left - edge) + Math.max(0, pointerX - right + edge);
		if (!past) return;
		list.scrollLeft += Math.min(pace, Math.max(-pace, past / 4));
		place();
	}

	function drop() {
		if (dragging) {
			dropped = performance.now();
			if (changed) onmoved?.();
		}
		release();
	}

	function release() {
		clearTimeout(timer);
		cancelAnimationFrame(scrolling);
		press = undefined;
		dragging = undefined;
		removeEventListener('pointermove', move);
		removeEventListener('pointerup', drop);
		removeEventListener('pointercancel', drop);
	}

	// A drag that can't go on, such as once a voice starts recording, ends where the page is.
	$effect(() => {
		if (!movable) untrack(drop);
	});

	// A finger dragging a page mustn't scroll the strip too. Only a listener that isn't passive can say so.
	$effect(() => {
		const strip = list;
		if (!strip) return;
		const hold = (event: TouchEvent) => {
			if (dragging && event.cancelable) event.preventDefault();
		};
		strip.addEventListener('touchmove', hold, { passive: false });
		return () => strip.removeEventListener('touchmove', hold);
	});

	// A drag under way ends with the strip. An effect's ending, unlike `onDestroy`, never runs while prerendering.
	$effect(() => release);
</script>

<!-- A long press on a page picks it up, so it doesn't also open the browser's menu for pictures. -->
<ol
	bind:this={list}
	class="flex [scrollbar-width:none] gap-2 overflow-x-auto overscroll-x-contain py-2"
	aria-label={t.strip}
	oncontextmenu={(event) => event.preventDefault()}
>
	{#each pages as { page, thumb }, at (page.id)}
		{@const open = !live && at === index}
		{@const board = at === 0 && cover ? cloths[cover.colour].board : undefined}
		{@const told = toldVoices(page).length}
		<li class="shrink-0 {dragging === page.id ? 'z-10' : ''}" animate:flip={{ duration: 200 }}>
			<button
				type="button"
				class="relative block h-18 overflow-hidden rounded-2xl bg-dusk ring-white transition select-none {dragging ===
				page.id
					? 'scale-110 cursor-grabbing shadow-lg ring-4 shadow-black/50 ring-sky'
					: open
						? 'ring-4'
						: 'opacity-80 ring-1 ring-white/15 hover:opacity-100'} {board ? 'p-1 pl-2' : ''}"
				style:aspect-ratio={ratio}
				style:background-color={board}
				aria-label={at ? t.page(at, isTold(page)) : t.coverPage(isTold(page))}
				aria-current={open}
				onpointerdown={(event) => down(event, page.id)}
				onclick={() => performance.now() - dropped > 400 && onselect(at)}
			>
				{#if thumb}
					<img
						src={thumb}
						alt=""
						class="size-full object-cover {board ? 'rounded-sm shadow-md ring-2 ring-white' : ''}"
						draggable="false"
					/>
				{/if}
				<span
					class="absolute bottom-1 left-1 grid min-w-6 place-items-center rounded-full bg-night/75 px-1.5 font-display text-sm font-semibold"
					aria-hidden="true"
				>
					{#if at}{at}{:else}<Icon name="bookOpen" class="my-1 size-4" />{/if}
				</span>
				<span class="absolute top-1 right-1 flex gap-1" aria-hidden="true">
					{#if page.voices.some(({ mouth }) => mouth)}
						<span class="grid size-6 place-items-center rounded-full bg-pink text-night">
							<Icon name="smile" class="size-4" />
						</span>
					{/if}
					{#if told}
						<span
							class="grid h-6 min-w-6 place-items-center gap-0.5 rounded-full bg-sun px-1 font-display text-sm font-bold text-night {told >
							1
								? 'grid-flow-col'
								: ''}"
						>
							<Icon name="mic" class="size-4" />{#if told > 1}{told}{/if}
						</span>
					{/if}
				</span>
			</button>
		</li>
	{/each}
	{#if pages.length}
		<li class="shrink-0">
			<button
				type="button"
				class="grid h-18 place-items-center rounded-2xl border-2 border-dashed transition {live
					? 'border-coral bg-coral/15 text-coral'
					: 'border-white/30 text-white/80 hover:border-white/60'}"
				style:aspect-ratio={ratio}
				aria-label={t.newPage}
				aria-current={live}
				onclick={onnew}
			>
				<Icon name="plus" class="size-7" />
			</button>
		</li>
	{/if}
</ol>

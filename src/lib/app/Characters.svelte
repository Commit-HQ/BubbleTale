<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import type { Point } from '#lib/studio/mouth.ts';
	import { wake } from '#lib/studio/sound.ts';
	import type { Voice } from '#lib/studio/stories.ts';
	import type { Snippet } from 'svelte';
	import { voiceColours } from './ui.ts';

	// The characters that talk on the open page, one round button each in its colour, in the order they're heard,
	// one under another with their rows beside them, and a dashed one for someone new while there's room. Each button does three things, told apart by what the
	// finger does: dragged, it carries the character's mouth onto the picture, where the stage shows where it would
	// go; held still, it's the character's walkie-talkie, recording while it's held, with a ring that grows with the
	// voice; tapped, it plays what the character said. The dashed button held still records a voice with no mouth, a
	// narrator's. Space or Enter, held, talks from a keyboard.
	let {
		voices,
		chosen,
		speaking,
		recording,
		room,
		loudness,
		t,
		oncarry,
		ondrop,
		ontalk,
		onstop,
		ontap,
		row
	}: {
		voices: Voice[];
		chosen: number;
		/** The voice heard now, if any. */
		speaking: number | undefined;
		/** Whether the microphone records. */
		recording: boolean;
		/** Whether there's room for another character. */
		room: boolean;
		loudness: () => number;
		t: Messages['app']['studio'];
		/** Where a dragged button is in the window, or nowhere once it's let go. */
		oncarry: (at: number, where: Point | undefined) => void;
		ondrop: (at: number) => void;
		ontalk: (at: number) => void;
		onstop: () => void;
		ontap: (at: number) => void;
		/** What shows beside each button, in its row: the character's name, how long it talked, its controls. */
		row?: Snippet<[{ at: number; voice: Voice | undefined }]>;
	} = $props();

	/** How long a finger rests on a button before it talks, so a drag can start first. */
	const holdFor = 300;
	/** How far a finger moves before a press is a drag. */
	const dragFrom = 10;

	/** A finger on a button, which knows the button by its voice's ID, or "new" for the dashed one: a voice told
	 * meanwhile can take the dashed button's place, and a page opened meanwhile can take the voice away. */
	type Press = {
		pointer: number;
		key: string;
		from: Point;
		where: Point;
		mode: 'wait' | 'talk' | 'carry';
	};
	let press = $state<Press>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	let keyed = $state<number>();
	let ring = $state(0);

	const colour = (at: number) => voiceColours[at % voiceColours.length];
	const buttons = $derived([
		...voices.map((voice, at) => ({ at, voice, fresh: false })),
		...(room ? [{ at: voices.length, voice: undefined, fresh: true }] : [])
	]);
	/** Where the button a finger is on is now, or -1 if it's gone. */
	const indexOf = (key: string) =>
		key === 'new' ? voices.length : voices.findIndex((voice) => voice.id === key);
	const pressed = $derived(press ? indexOf(press.key) : -1);
	const talking = $derived(
		press?.mode === 'talk' ? pressed : keyed !== undefined && recording ? keyed : undefined
	);

	// A button whose voice has gone, as another page opened, lets go of the finger on it, which it won't hear lift;
	// so do the buttons when they go, as the camera opens or the page is watched.
	$effect(() => {
		if (press && pressed < 0) cancel();
	});
	$effect(() => () => finish(true));

	// The ring follows the voice every frame while a button talks.
	$effect(() => {
		if (talking === undefined) return;
		let frame = requestAnimationFrame(function follow() {
			ring = loudness();
			frame = requestAnimationFrame(follow);
		});
		return () => cancelAnimationFrame(frame);
	});

	function down(event: PointerEvent, key: string) {
		if (press || recording || event.button > 0) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		// The tap readies the sound, which a voice played back after the hold needs on iPad and iPhone.
		wake();
		const from = { x: event.clientX, y: event.clientY };
		press = { pointer: event.pointerId, key, from, where: from, mode: 'wait' };
		// The finger is heard lifting wherever it is, even if its button has gone meanwhile.
		addEventListener('pointerup', lifted);
		addEventListener('pointercancel', lifted);
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (press?.mode !== 'wait') return;
			press.mode = 'talk';
			ontalk(indexOf(press.key));
		}, holdFor);
	}

	function move(event: PointerEvent) {
		if (press?.pointer !== event.pointerId) return;
		press.where = { x: event.clientX, y: event.clientY };
		const { from, where } = press;
		if (press.mode === 'wait' && Math.hypot(where.x - from.x, where.y - from.y) > dragFrom) {
			clearTimeout(timer);
			press.mode = 'carry';
		}
		if (press.mode === 'carry') oncarry(indexOf(press.key), press.where);
	}

	function lifted(event: PointerEvent) {
		up(event, event.type === 'pointercancel');
	}

	function up(event: PointerEvent, cancelled = false) {
		if (press?.pointer !== event.pointerId) return;
		finish(cancelled);
	}

	/** Lets go of the button: a voice told stops, a button carried drops, a tap plays. */
	function finish(cancelled: boolean) {
		if (!press) return;
		clearTimeout(timer);
		removeEventListener('pointerup', lifted);
		removeEventListener('pointercancel', lifted);
		const { mode, key } = press;
		const at = indexOf(key);
		press = undefined;
		if (mode === 'talk') return onstop();
		if (mode === 'carry') {
			if (!cancelled && at >= 0) ondrop(at);
			return oncarry(at, undefined);
		}
		if (!cancelled && at >= 0) ontap(at);
	}

	function cancel() {
		finish(true);
	}

	/** Focus leaving a button held with a key stops its voice, since the key's lifting goes elsewhere. */
	function blur(at: number) {
		if (keyed !== at) return;
		keyed = undefined;
		onstop();
	}

	function key(event: KeyboardEvent, at: number, down: boolean) {
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (down && !event.repeat && keyed === undefined && !press && !recording) {
			wake();
			keyed = at;
			ontalk(at);
		} else if (!down && keyed === at) {
			keyed = undefined;
			onstop();
		}
	}
</script>

<div class="flex flex-col items-stretch gap-2" role="group" aria-label={t.voices}>
	{#each buttons as { at, voice, fresh } (voice?.id ?? 'new')}
		{@const now = talking === at}
		<div class="flex items-center gap-2">
			<button
				type="button"
				class="relative grid size-14 shrink-0 touch-none place-items-center rounded-full shadow-lg transition select-none active:scale-95 disabled:opacity-40 motion-reduce:active:scale-100 {fresh
					? 'border-[3px] border-dashed border-white/70 bg-white/10 text-white'
					: 'text-night ring-white'} {at === chosen && !fresh ? 'ring-4' : ''} {now
					? 'scale-110 bg-coral! text-white'
					: ''} {speaking === at ? 'scale-110' : ''} {pressed === at && press?.mode === 'carry'
					? 'opacity-30'
					: ''}"
				style:background-color={fresh ? undefined : colour(at)}
				aria-label={fresh || !voice
					? t.addVoice
					: t.voice(voice.mouth ? t.character(at + 1) : t.narrator, Boolean(voice.sound))}
				aria-pressed={fresh ? undefined : at === chosen}
				disabled={recording && !now}
				onpointerdown={(event) => down(event, voice?.id ?? 'new')}
				onpointermove={move}
				onpointerup={(event) => up(event)}
				onpointercancel={(event) => up(event, true)}
				onkeydown={(event) => key(event, at, true)}
				onkeyup={(event) => key(event, at, false)}
				onblur={() => blur(at)}
				oncontextmenu={(event) => event.preventDefault()}
			>
				{#if now}
					<span
						class="pointer-events-none absolute inset-0 rounded-full bg-coral/40 transition-transform duration-75"
						style:transform="scale({1.1 + ring * 0.6})"
						aria-hidden="true"
					></span>
				{/if}
				<Icon name={fresh ? 'smile' : voice?.mouth ? 'mic' : 'bookOpen'} class="relative size-7" />
				{#if fresh}
					<span
						class="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-white text-night"
						aria-hidden="true"
					>
						<Icon name="hand" class="size-4" />
					</span>
				{:else if voice?.sound}
					<span
						class="absolute -top-1 -right-1 grid size-6 place-items-center rounded-full bg-mint text-night ring-2 ring-night"
						aria-hidden="true"
					>
						<Icon name="check" class="size-4" />
					</span>
				{/if}
			</button>
			{#if row}{@render row({ at, voice })}{/if}
		</div>
	{/each}
</div>

{#if press?.mode === 'carry'}
	<!-- The button under the finger as it's carried to a mouth. -->
	<span
		class="pointer-events-none fixed z-50 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-night opacity-80 shadow-2xl ring-4 ring-white"
		style:left="{press.where.x}px"
		style:top="{press.where.y}px"
		style:background-color={colour(pressed)}
		aria-hidden="true"
	>
		<Icon name="smile" class="size-7" />
	</span>
{/if}

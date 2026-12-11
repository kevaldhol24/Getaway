"""
Turns the recorded sounds and music Keval picked (sound board 2, 11 Dec 2026) into the game's files in public/audio/,
and records their loop lengths in public/audio/audio.json. Sources are free packs on OpenGameArt (CC0 or CC-BY, listed
in public/CREDITS.txt); download them into one folder first (see SOURCES for the page of each).

Run: python3 tools/import-sounds.py <download-folder>   (needs ffmpeg and numpy)

One-shots are trimmed of leading silence and brought to the same loudness. Loops are cut with a crossfade so they
loop without a click, then written with their first PAD seconds repeated (as tools/make-audio.ts does), so the game can
loop them exactly whether or not the browser trims the MP3 lead-in. Music is kept whole (the game plays a playlist).
"""
import glob, json, os, subprocess, sys
import numpy as np

SR = 44100
PAD = 0.25
OUT = 'public/audio'

# name in the game -> (OpenGameArt page, file name(s) to mix, kind, options)
SOURCES = {
    'tap':      ('interface-sounds', ['click_001.ogg'], 'shot', {}),
    'tap2':     ('51-ui-sound-effects-buttons-switches-and-clicks', ['click1.wav'], 'shot', {}),
    'buy':      ('12-coin-sound-effects', ['coin.3.ogg'], 'shot', {}),
    'confirm':  ('interface-sounds', ['confirmation_001.ogg'], 'shot', {}),
    'crash':    ('crash-collision', ['qubodup-crash.ogg'], 'shot', {}),
    'knock':    ('75-cc0-breaking-falling-hit-sfx', ['bfh1_metal_hit_02.ogg'], 'shot', {}),
    'takedown': ('crash-collision + 50-cc0-retro-synth-sfx', ['qubodup-crash.ogg', 'retro_explosion_01.ogg'], 'shot', {}),
    'boom':     ('50-cc0-retro-synth-sfx', ['retro_explosion_01.ogg'], 'shot', {}),
    'power':    ('50-cc0-retro-synth-sfx', ['power_up_04.ogg'], 'shot', {}),
    'splash':   ('40-cc0-water-splash-slime-sfx', ['splash_01.ogg'], 'shot', {}),
    'screech':  ('car-tire-squeal-skid-loop', ['pv_tires_squal_loop.wav.mp3'], 'loop', {'fade': 0.3}),
    'engine1':  ('racing-car-engine-sound-loops', ['loop_1_0.wav'], 'loop', {'fade': 0.06}),
    'engine2':  ('racing-car-engine-sound-loops', ['loop_2_0.wav'], 'loop', {'fade': 0.06}),
    'engine4':  ('racing-car-engine-sound-loops', ['loop_4_0.wav'], 'loop', {'fade': 0.06}),
    'rotor':    ('helicopter-sounds', ['helicopter_0.mp3'], 'loop', {'start': 6, 'len': 4, 'fade': 0.6}),
    # Sound board 3 (11 Dec 2026).
    'crate':    ('35-wooden-crackshitsdestructions', ['pv_wood.mp3.ogg'], 'shot', {'start': 10.15, 'len': 0.9}),
    'bump':     ('75-cc0-breaking-falling-hit-sfx', ['bfh1_rock_hit_01.ogg'], 'shot', {}),
    'levelUp':  ('level-up-sound-effects', ['glassbell.wav'], 'shot', {'max': 4}),
    'cpNew':    ('stunt-rally-sounds', ['lap.wav'], 'shot', {}),
    'siren':    ('sirens-and-alarm-noise', ['siren_0.mp3'], 'loop', {'start': 20, 'len': 9.5, 'fade': 0.5}),
    'music-garage': ('lunar-strings-chill-trance', ['fato_shadow_-_lunar_strings.ogg'], 'music', {'max': 240}),
    'music-chase':  ('chase', ['Chase.ogg'], 'music', {}),
    'music-cyber':  ('cyber-runner-music', ['cyber_runner.ogg'], 'music', {}),
    'music-vice':   ('vice-police', ['vice.mp3'], 'music', {}),
}


def find(root, name):
    hits = [p for p in glob.glob(f'{root}/**/{glob.escape(name)}', recursive=True) if '__MACOSX' not in p]
    if not hits:
        sys.exit(f'missing {name} in {root}')
    return hits[0]


def decode(path, channels=1):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, channels).copy()


def encode(x, name, kbps, filters=None):
    ch = x.shape[1]
    args = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-']
    if filters:
        args += ['-af', filters]
    args += ['-ac', str(ch), '-ar', str(SR), '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', f'{OUT}/{name}.mp3']
    subprocess.run(args, input=x.astype(np.float32).tobytes(), check=True)


def loudness_gain(x, target_rms):
    rms = float(np.sqrt(np.mean(x ** 2))) or 1.0
    g = target_rms / rms
    return min(g, 0.89 / (float(np.abs(x).max()) or 1.0))


def crossfade_loop(x, start, length, fade):
    s, n, f = int(start * SR), int(length * SR), int(fade * SR)
    seg = x[s:s + n + f]
    n = min(n, len(seg) - f)
    out = seg[:n].copy()
    t = np.linspace(0, np.pi / 2, f)[:, None]
    # The tail past the loop point is faded into the head (equal power), so the end flows into the start.
    out[:f] = seg[:f] * np.sin(t) + seg[n:n + f] * np.cos(t)
    return out


def main(root):
    os.makedirs(OUT, exist_ok=True)
    manifest_path = f'{OUT}/audio.json'
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {'pad': PAD, 'loops': {}}
    for name, (page, files, kind, opt) in SOURCES.items():
        if kind == 'music':
            x = decode(find(root, files[0]), 2)
            if 'max' in opt:
                # A long track is cut short (smaller download) with a fade; the game crossfades it into its start.
                x = x[: int(opt['max'] * SR)]
                f = int(3 * SR)
                x[-f:] *= np.linspace(1, 0, f)[:, None]
            encode(x, name, 112, 'loudnorm=I=-16:TP=-1.5:LRA=11')
            manifest.setdefault('music', {})[name] = {'length': round(len(x) / SR, 3)}
            continue
        layers = [decode(find(root, f)) for f in files]
        if kind == 'shot' and 'start' in opt:
            layers = [l[int(opt['start'] * SR): int((opt['start'] + opt['len']) * SR)] for l in layers]
        n = max(len(l) for l in layers)
        x = np.zeros((n, 1), np.float32)
        for l in layers:
            # Each layer starts at its first sound, so a mix hits together.
            i = int(np.argmax(np.abs(l[:, 0]) > 0.01))
            l = l[i:]
            x[:len(l)] += l
        if kind == 'shot':
            x = x[: int(opt.get('max', 3) * SR)]
            end = len(x) - int(np.argmax(np.abs(x[::-1, 0]) > 0.003))
            x = x[: end + int(0.02 * SR)]
            x *= loudness_gain(x, 0.2)
            ramp = min(len(x), int(0.01 * SR))
            x[-ramp:] *= np.linspace(1, 0, ramp)[:, None]
            encode(x, name, 96)
        else:
            length = opt.get('len', len(x) / SR - opt['fade'])
            loop = crossfade_loop(x, opt.get('start', 0), length, opt['fade'])
            loop *= loudness_gain(loop, 0.2)
            padded = np.concatenate([loop, loop[: int(PAD * SR)]])
            manifest['loops'][name] = {'loop': len(loop) / SR}
            encode(padded, name, 96)
        print(name, 'ok')
    manifest['pad'] = PAD
    json.dump(manifest, open(manifest_path, 'w'), indent=1)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/oga/dl')

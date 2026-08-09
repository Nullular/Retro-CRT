// RetroCRT — CRT retro effect for VS Code
//
// Recreates the visual style of Windows Terminal's `experimental.retroTerminalEffect`
// (samples/PixelShaders/Retro.hlsl) using CSS injected into the workbench:
//   - Phosphor glow:  Retro.hlsl adds a Gaussian blur of the frame back at 0.3
//     intensity. Here: layered `text-shadow` with no color, so every character
//     glows in its own theme color — works with any color theme.
//   - Scanlines:      Retro.hlsl multiplies alternate pixel rows by 0.5
//     (SquareWave). Here: a fixed repeating-linear-gradient overlay.
//
// VS Code's extension API cannot style the workbench, so — like the
// Synthwave '84 extension — the Enable command appends a marked injection
// block to VS Code's workbench bundle. Disable removes it cleanly.

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');

const START_MARK = '/* CRT-RETRO-START */';
const END_MARK = '/* CRT-RETRO-END */';
const STATE_KEY = 'crtRetro.enabled';

function findWorkbenchFile() {
    const candidates = [
        // Current desktop builds
        'out/vs/workbench/workbench.desktop.main.js',
        // Older / alternate layouts
        'out/vs/workbench/electron-sandbox/workbench/workbench.js',
        'out/vs/workbench/workbench.web.main.js',
    ];
    for (const rel of candidates) {
        const p = path.join(vscode.env.appRoot, rel);
        if (fs.existsSync(p)) {
            return p;
        }
    }
    return null;
}

function buildCss() {
    const cfg = vscode.workspace.getConfiguration('crtRetro');
    const scope = cfg.get('scope', 'workbench');
    const glowRadius = cfg.get('glowRadius', 3);
    const intensity = cfg.get('scanlineIntensity', 0.25);
    const period = Math.max(2, Math.round(cfg.get('scanlinePeriod', 2)));
    const flicker = cfg.get('flicker', false);

    const half = period / 2;
    const glowTarget = scope === 'editorOnly' ? '.monaco-editor' : '.monaco-workbench';
    const overlayTarget = scope === 'editorOnly'
        ? '.monaco-workbench .part.editor'
        : '.monaco-workbench';
    const overlayPosition = scope === 'editorOnly' ? 'absolute' : 'fixed';

    let css = '';

    if (glowRadius > 0) {
        // No color given => currentColor: each element glows in its own
        // theme color, so this is theme-agnostic. Two layers approximate the
        // wide Gaussian in Retro.hlsl (sigma = 2 * scale) at 0.3 strength.
        css += `
${glowTarget} {
    text-shadow: 0 0 ${glowRadius}px, 0 0 ${glowRadius * 3}px;
}`;
    }

    if (intensity > 0) {
        css += `
${overlayTarget}::after {
    content: "";
    position: ${overlayPosition};
    inset: 0;
    z-index: 2147483647;
    pointer-events: none;
    background: repeating-linear-gradient(
        to bottom,
        rgba(0, 0, 0, 0) 0px,
        rgba(0, 0, 0, 0) ${half}px,
        rgba(0, 0, 0, ${intensity}) ${half}px,
        rgba(0, 0, 0, ${intensity}) ${period}px
    );
}`;
    }

    if (flicker) {
        css += `
@keyframes crt-retro-flicker {
    0%, 91%, 94%, 100% { opacity: 1; }
    92% { opacity: 0.965; }
    97% { opacity: 0.985; }
}
${glowTarget} {
    animation: crt-retro-flicker 4s infinite;
}`;
    }

    return css;
}

function buildInjection() {
    const css = buildCss();
    return [
        START_MARK,
        '(function () {',
        '    try {',
        "        var el = document.getElementById('crt-retro-style');",
        '        if (!el) {',
        "            el = document.createElement('style');",
        "            el.id = 'crt-retro-style';",
        '            document.head.appendChild(el);',
        '        }',
        `        el.textContent = ${JSON.stringify(css)};`,
        '    } catch (e) {',
        "        console.error('RetroCRT:', e);",
        '    }',
        '})();',
        END_MARK,
    ].join('\n');
}

function stripInjection(content) {
    const start = content.indexOf(START_MARK);
    if (start === -1) {
        return content;
    }
    const end = content.indexOf(END_MARK, start);
    const tail = end === -1 ? '' : content.slice(end + END_MARK.length);
    // Enable wraps the block in newlines; drop those too, so Disable restores
    // the bundle byte-for-byte and repeated enable/disable cycles don't
    // accumulate blank lines.
    return content.slice(0, start).replace(/\n$/, '') + tail.replace(/^\n/, '');
}

function isEnabledOnDisk(file) {
    try {
        return fs.readFileSync(file, 'utf8').includes(START_MARK);
    } catch {
        return false;
    }
}

async function writeWorkbench(file, content) {
    try {
        fs.writeFileSync(file, content, 'utf8');
        return true;
    } catch (e) {
        if (e.code === 'EPERM' || e.code === 'EACCES') {
            vscode.window.showErrorMessage(
                'RetroCRT: no permission to write to the VS Code installation. ' +
                'Run VS Code as administrator once to enable/disable the effect, ' +
                'or use a user-scope (non-system) install of VS Code.'
            );
        } else {
            vscode.window.showErrorMessage(`RetroCRT: failed to patch workbench: ${e.message}`);
        }
        return false;
    }
}

async function promptReload(message) {
    const pick = await vscode.window.showInformationMessage(message, 'Reload Window');
    if (pick === 'Reload Window') {
        vscode.commands.executeCommand('workbench.action.reloadWindow');
    }
}

async function enable(context, silent) {
    const file = findWorkbenchFile();
    if (!file) {
        vscode.window.showErrorMessage('RetroCRT: could not locate the VS Code workbench bundle.');
        return;
    }

    if (!silent && !context.globalState.get(STATE_KEY)) {
        const pick = await vscode.window.showWarningMessage(
            'RetroCRT patches a VS Code installation file to inject its CSS ' +
            '(same technique as Synthwave ’84). VS Code will show a harmless ' +
            '"installation appears to be corrupt" notice — choose "Don’t Show Again". ' +
            'Disable the effect any time with "RetroCRT: Disable Effect".',
            'Proceed', 'Cancel'
        );
        if (pick !== 'Proceed') {
            return;
        }
    }

    let content = fs.readFileSync(file, 'utf8');

    // One-time backup of the pristine bundle for this VS Code version.
    const backup = file + '.retrocrt-backup';
    if (!content.includes(START_MARK) && !fs.existsSync(backup)) {
        try {
            fs.writeFileSync(backup, content, 'utf8');
        } catch {
            // Backup is best-effort; the injection block is removable on its own.
        }
    }

    content = stripInjection(content) + '\n' + buildInjection() + '\n';
    if (await writeWorkbench(file, content)) {
        await context.globalState.update(STATE_KEY, true);
        await promptReload('RetroCRT effect enabled. Reload to see it.');
    }
}

async function disable(context) {
    const file = findWorkbenchFile();
    if (!file) {
        vscode.window.showErrorMessage('RetroCRT: could not locate the VS Code workbench bundle.');
        return;
    }
    const content = fs.readFileSync(file, 'utf8');
    if (!content.includes(START_MARK)) {
        await context.globalState.update(STATE_KEY, false);
        vscode.window.showInformationMessage('RetroCRT effect is not currently applied.');
        return;
    }
    if (await writeWorkbench(file, stripInjection(content))) {
        await context.globalState.update(STATE_KEY, false);
        await promptReload('RetroCRT effect disabled. Reload to restore the normal look.');
    }
}

function activate(context) {
    context.subscriptions.push(
        vscode.commands.registerCommand('crtRetro.enable', () => enable(context, false)),
        vscode.commands.registerCommand('crtRetro.disable', () => disable(context))
    );

    // If settings change while enabled, offer to re-apply with the new values.
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(async (e) => {
            if (e.affectsConfiguration('crtRetro') && context.globalState.get(STATE_KEY)) {
                const pick = await vscode.window.showInformationMessage(
                    'RetroCRT settings changed. Re-apply the effect?', 'Re-apply'
                );
                if (pick === 'Re-apply') {
                    enable(context, true);
                }
            }
        })
    );

    // A VS Code update replaces the workbench bundle and wipes the injection.
    const file = findWorkbenchFile();
    if (context.globalState.get(STATE_KEY) && file && !isEnabledOnDisk(file)) {
        vscode.window.showInformationMessage(
            'A VS Code update removed the RetroCRT effect. Re-apply it?', 'Re-apply'
        ).then((pick) => {
            if (pick === 'Re-apply') {
                enable(context, true);
            }
        });
    }
}

function deactivate() { }

module.exports = { activate, deactivate };

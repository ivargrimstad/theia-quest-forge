// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import * as React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { Navigatable } from '@theia/core/lib/browser/navigatable-types';
import URI from '@theia/core/lib/common/uri';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { EditorManager } from '@theia/editor/lib/browser';
import { formatModifier, modifierFor } from '../../common/dice.js';
import { ABILITIES, ABILITY_INFO, Ability, DuckSheet } from '../../common/quest-model.js';
import { DiceLog } from '../dice/dice-log.js';

export const DuckSheetWidgetOptions = Symbol('DuckSheetWidgetOptions');
export interface DuckSheetWidgetOptions {
    uri: string;
}

/**
 * A form-based editor for `*.duck.json` character sheets. Changes are saved
 * straight back to the JSON file, so the text view, the encounter validator and
 * the AI agent all see the same data.
 */
@injectable()
export class DuckSheetWidget extends ReactWidget implements Navigatable {

    static readonly ID = 'questforge.duck-sheet';

    @inject(DuckSheetWidgetOptions) protected readonly options: DuckSheetWidgetOptions;
    @inject(FileService) protected readonly fileService: FileService;
    @inject(EditorManager) protected readonly editorManager: EditorManager;
    @inject(DiceLog) protected readonly diceLog: DiceLog;

    protected uri: URI;
    protected sheet: DuckSheet | undefined;
    protected error: string | undefined;
    protected lastWritten: string | undefined;
    protected saveTimer: ReturnType<typeof setTimeout> | undefined;

    @postConstruct()
    protected init(): void {
        this.uri = new URI(this.options.uri);
        this.id = `${DuckSheetWidget.ID}:${this.options.uri}`;
        this.title.label = this.uri.path.base.replace(/\.duck\.json$/, '');
        this.title.caption = this.uri.path.fsPath();
        this.title.iconClass = 'codicon codicon-feedback';
        this.title.closable = true;
        this.addClass('qf-sheet');
        this.toDispose.push(this.fileService.onDidFilesChange(event => {
            if (event.contains(this.uri)) {
                this.load();
            }
        }));
        this.load();
    }

    getResourceUri(): URI | undefined {
        return this.uri;
    }

    createMoveToUri(resourceUri: URI): URI | undefined {
        return resourceUri;
    }

    protected async load(): Promise<void> {
        try {
            const text = (await this.fileService.read(this.uri)).value;
            if (text === this.lastWritten && this.sheet) {
                return;
            }
            this.sheet = JSON.parse(text) as DuckSheet;
            this.sheet.abilities = { ...Object.fromEntries(ABILITIES.map(a => [a, 10])), ...this.sheet.abilities } as Record<Ability, number>;
            this.sheet.traits ??= [];
            this.sheet.inventory ??= [];
            this.error = undefined;
            this.title.label = this.sheet.name || this.title.label;
        } catch (e) {
            this.error = `This duck sheet could not be read: ${e instanceof Error ? e.message : e}`;
        }
        this.update();
    }

    protected change(mutate: (sheet: DuckSheet) => void): void {
        if (!this.sheet) {
            return;
        }
        mutate(this.sheet);
        this.title.label = this.sheet.name || this.title.label;
        this.update();
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
        }
        this.saveTimer = setTimeout(() => this.save(), 400);
    }

    protected async save(): Promise<void> {
        if (this.sheet) {
            this.lastWritten = JSON.stringify(this.sheet, undefined, 2) + '\n';
            await this.fileService.write(this.uri, this.lastWritten);
        }
    }

    protected render(): React.ReactNode {
        if (this.error) {
            return <div className='qf-sheet-error'>
                <p>🦆💦 {this.error}</p>
                <button className='theia-button' onClick={() => this.editorManager.open(this.uri)}>Open as JSON</button>
            </div>;
        }
        const s = this.sheet;
        if (!s) {
            return <div className='qf-sheet-loading'>Fluffing feathers…</div>;
        }
        const hpPct = Math.round(100 * s.hp / Math.max(1, s.maxHp));
        return <div className='qf-sheet-root'>
            <header className='qf-sheet-header'>
                <input className='qf-portrait' value={s.portrait ?? '🦆'} maxLength={4} title='Portrait (emoji)'
                    onChange={e => this.change(x => x.portrait = e.target.value)} />
                <div className='qf-sheet-identity'>
                    <input className='qf-sheet-name' value={s.name} onChange={e => this.change(x => x.name = e.target.value)} />
                    <div className='qf-sheet-subtitle'>
                        <input value={s.species} title='Species' onChange={e => this.change(x => x.species = e.target.value)} />
                        <input value={s.calling} title='Calling' onChange={e => this.change(x => x.calling = e.target.value)} />
                    </div>
                </div>
                <div className='qf-level'>
                    <label>Level</label>
                    <div className='qf-stepper'>
                        <button onClick={() => this.change(x => x.level = Math.max(1, x.level - 1))}>−</button>
                        <span>{s.level}</span>
                        <button onClick={() => this.change(x => x.level = Math.min(20, x.level + 1))}>+</button>
                    </div>
                </div>
                <button className='theia-button secondary qf-json-btn' title='Open the raw JSON in a text editor'
                    onClick={() => this.editorManager.open(this.uri, { mode: 'reveal', widgetOptions: { mode: 'split-right' } })}>
                    <i className='codicon codicon-json' /> JSON
                </button>
            </header>

            <section className='qf-vitals'>
                <div className='qf-vital'>
                    <label>Hit points</label>
                    <div className='qf-hp-row'>
                        <input type='number' value={s.hp} onChange={e => this.change(x => x.hp = Number(e.target.value))} />
                        <span>/</span>
                        <input type='number' value={s.maxHp} onChange={e => this.change(x => x.maxHp = Number(e.target.value))} />
                    </div>
                    <div className={`qf-hp-bar ${hpPct > 60 ? 'good' : hpPct > 25 ? 'hurt' : 'critical'}`}><div style={{ width: `${Math.min(100, hpPct)}%` }} /></div>
                </div>
                <div className='qf-vital'>
                    <label>Initiative</label>
                    <div className='qf-hp-row'>
                        <input type='number' value={s.initiativeBonus} onChange={e => this.change(x => x.initiativeBonus = Number(e.target.value))} />
                        <button className='qf-roll-btn' title='Roll initiative'
                            onClick={() => this.diceLog.roll(`d20${formatModifier(s.initiativeBonus)}`, `${s.name} (initiative)`)}>🎲</button>
                    </div>
                </div>
            </section>

            <section className='qf-abilities'>
                {ABILITIES.map(ability => {
                    const score = s.abilities[ability];
                    const mod = modifierFor(score);
                    return <div key={ability} className='qf-ability' title={ABILITY_INFO[ability].hint}>
                        <label>{ABILITY_INFO[ability].label}</label>
                        <div className='qf-mod'>{formatModifier(mod)}</div>
                        <input type='number' value={score}
                            onChange={e => this.change(x => x.abilities[ability] = Number(e.target.value))} />
                        <button className='qf-roll-btn' title={`Roll a ${ABILITY_INFO[ability].label} check`}
                            onClick={() => this.diceLog.roll(`d20${formatModifier(mod)}`, `${s.name} (${ABILITY_INFO[ability].label})`)}>🎲</button>
                    </div>;
                })}
            </section>

            <section className='qf-lists'>
                {this.renderList('Traits', s.traits, v => this.change(x => x.traits = v))}
                {this.renderList('Inventory', s.inventory, v => this.change(x => x.inventory = v))}
            </section>

            <section className='qf-notes'>
                <label>Notes</label>
                <textarea value={s.notes ?? ''} rows={3} onChange={e => this.change(x => x.notes = e.target.value)} />
            </section>
        </div>;
    }

    protected renderList(label: string, items: string[], onChange: (items: string[]) => void): React.ReactNode {
        return <div className='qf-list'>
            <label>{label}</label>
            <textarea value={items.join('\n')} rows={Math.max(3, items.length + 1)} placeholder='One per line'
                onChange={e => onChange(e.target.value.split('\n'))}
                onBlur={() => onChange(items.map(i => i.trim()).filter(Boolean))} />
        </div>;
    }
}

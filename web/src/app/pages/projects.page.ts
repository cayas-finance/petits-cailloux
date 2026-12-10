import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardSelectImports } from '@/shared/components/select';
import { ZardTableImports } from '@/shared/components/table';
import { ZardSonnerService } from '@/shared/components/sonner';
import { Api, FORMATS, Format, Project, Quarter, STATUSES, Status, errorMessage, statusLabel } from '../core/api';
import { shortDay } from '../core/dates';
import { cycleLabel, statusBadgeType } from './project-labels';

@Component({
  selector: 'app-projects',
  imports: [RouterLink, ZardButtonComponent, ZardBadgeComponent, ...ZardSelectImports, ...ZardTableImports],
  template: `
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold">Projets</h1>
          <p class="text-sm text-muted-foreground">Un pari a un owner et un cycle une fois misé. Un sujet court a un demandeur et se décide au point hebdo.</p>
        </div>
        <a z-button routerLink="/projects/new">Nouveau projet</a>
      </div>

      <div class="flex flex-wrap gap-4">
        <label class="flex items-center gap-2 text-sm font-medium">
          Format
          <z-select class="w-40" [(zValue)]="formatFilter" zPlaceholder="Tous">
            <z-select-item zValue="all">Tous</z-select-item>
            @for (f of formats; track f[0]) {
              <z-select-item [zValue]="f[0]">{{ f[1] }}</z-select-item>
            }
          </z-select>
        </label>
        <div role="group" aria-labelledby="status-filter" class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span id="status-filter" class="font-medium">Statut</span>
          @for (s of statuses; track s[0]) {
            <label class="flex items-center gap-1.5">
              <input type="checkbox" class="size-4 accent-primary" [checked]="statusFilter().includes(s[0])" (change)="toggleStatus(s[0])" />
              {{ s[1] }}
            </label>
          }
          <button z-button zType="link" zSize="sm" class="px-0" (click)="showCandidates()">Candidats à la betting table</button>
          @if (statusFilter().length) {
            <button z-button zType="link" zSize="sm" class="px-0" (click)="statusFilter.set([])">Tout afficher</button>
          }
        </div>
        @if (owners().length) {
          <div role="group" aria-labelledby="owner-filter" class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span id="owner-filter" class="font-medium">Owner</span>
            @for (o of owners(); track o) {
              <label class="flex items-center gap-1.5">
                <input type="checkbox" class="size-4 accent-primary" [checked]="ownerFilter().includes(o)" (change)="toggleOwner(o)" />
                {{ o }}
              </label>
            }
            @if (ownerFilter().length) {
              <button z-button zType="link" zSize="sm" class="px-0" (click)="ownerFilter.set([])">Tout afficher</button>
            }
          </div>
        }
      </div>

      @if (loading()) {
        <p class="text-sm text-muted-foreground">Chargement…</p>
      } @else if (!visible().length) {
        <p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          @if (projects().length) {
            Aucun projet avec ces critères.
          } @else {
            Aucun projet pour l’instant.
          }
        </p>
      } @else {
        <p class="-mb-3 text-sm text-muted-foreground" aria-live="polite">{{ count() }}</p>
        <div class="relative overflow-x-auto rounded-lg border">
          <table z-table>
            <thead z-table-header>
              <tr z-table-row>
                <th z-table-head>Nom</th>
                <th z-table-head>Owner ou demandeur</th>
                <th z-table-head>Statut</th>
                <th z-table-head>Cycle</th>
                <th z-table-head>Objectifs</th>
                <th z-table-head><span class="sr-only">Pitch</span></th>
              </tr>
            </thead>
            <tbody z-table-body>
              @for (p of visible(); track p.id) {
                <tr z-table-row>
                  <td z-table-cell class="font-medium">
                    <a [routerLink]="['/projects', p.id]" class="hover:underline">{{ p.name }}</a>
                    @if (p.format === 'short') {
                      <z-badge zType="outline" class="ml-2">Court</z-badge>
                    }
                  </td>
                  <td z-table-cell class="text-muted-foreground">{{ p.owner ?? 'Demandé par ' + p.requester }}</td>
                  <td z-table-cell><z-badge [zType]="badge(p.status)">{{ statusLabel(p) }}</z-badge></td>
                  <td z-table-cell>
                    @if (p.cycle) {
                      {{ cycle(p.cycle) }}
                      <span class="text-muted-foreground"> · {{ short(p.cycle.startsOn) }}</span>
                    } @else {
                      <span class="text-muted-foreground">—</span>
                    }
                  </td>
                  <td z-table-cell>
                    @for (id of p.goalIds; track id) {
                      <div>{{ goalTitle(id) }}</div>
                    } @empty {
                      <span class="text-muted-foreground">—</span>
                    }
                  </td>
                  <td z-table-cell class="text-right">
                    <a [routerLink]="['/projects', p.id, 'pitch']" class="text-sm whitespace-nowrap text-primary hover:underline">{{ p.format === 'short' ? 'Lire le sujet' : 'Lire le pitch' }}</a>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class ProjectsPage {
  private readonly api = inject(Api);
  private readonly toast = inject(ZardSonnerService);

  protected readonly statuses = Object.entries(STATUSES) as [Status, string][];
  protected readonly projects = signal<Project[]>([]);
  private readonly quarters = signal<Quarter[]>([]);
  protected readonly loading = signal(true);
  protected readonly formats = Object.entries(FORMATS) as [Format, string][];
  /** Checked statuses; none checked shows every status */
  protected readonly statusFilter = signal<Status[]>([]);
  protected readonly formatFilter = signal('all');
  /** Checked owners; none checked shows every project, short topics included */
  protected readonly ownerFilter = signal<string[]>([]);
  protected readonly owners = computed(() =>
    [...new Set(this.projects().flatMap((p) => (p.owner ? [p.owner] : [])))].sort((a, b) => a.localeCompare(b, 'fr')),
  );

  protected readonly visible = computed(() =>
    this.projects().filter(
      (p) =>
        this.matchesStatus(p) &&
        this.matchesOwner(p) &&
        (this.formatFilter() === 'all' || p.format === this.formatFilter()),
    ),
  );
  /** Number of projects shown, out of the total when a filter hides some */
  protected readonly count = computed(() => {
    const shown = this.visible().length;
    const total = this.projects().length;
    const label = `${shown} projet${shown > 1 ? 's' : ''}`;
    return shown === total ? label : `${label} sur ${total}`;
  });
  private readonly goals = computed(
    () => new Map(this.quarters().flatMap((q) => q.goals.map((g) => [g.id, g.title] as const))),
  );

  protected readonly short = shortDay;
  protected readonly badge = statusBadgeType;
  protected readonly cycle = cycleLabel;
  protected readonly statusLabel = statusLabel;

  private matchesStatus(p: Project) {
    const f = this.statusFilter();
    return !f.length || f.includes(p.status);
  }
  private matchesOwner(p: Project) {
    const f = this.ownerFilter();
    return !f.length || (p.owner !== null && f.includes(p.owner));
  }
  protected toggleOwner(o: string) {
    this.ownerFilter.update((f) => (f.includes(o) ? f.filter((x) => x !== o) : [...f, o]));
  }
  protected toggleStatus(s: Status) {
    this.statusFilter.update((f) => (f.includes(s) ? f.filter((x) => x !== s) : [...f, s]));
  }
  /** Candidates to the betting table: bets with a ready pitch, or waiting for the next cycle */
  protected showCandidates() {
    this.statusFilter.set(['ready', 'waiting']);
    this.formatFilter.set('bet');
  }
  protected goalTitle(id: string) {
    return this.goals().get(id) ?? '?';
  }

  constructor() {
    this.load();
  }

  private async load() {
    try {
      const [ps, qs] = await Promise.all([this.api.projects(), this.api.quarters()]);
      this.projects.set(ps);
      this.quarters.set(qs);
    } catch (e) {
      this.toast.error(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}

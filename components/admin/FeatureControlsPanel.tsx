"use client";

import React from "react";
import Link from "next/link";
import {
  Smartphone,
  Globe,
  Sparkles,
  Gamepad2,
  Radio,
  Swords,
  Trophy,
  BarChart3,
  ExternalLink,
  RefreshCw,
  Check,
  EyeOff,
  BookOpen,
} from "lucide-react";
import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_DEFINITIONS,
  FEATURE_SECTIONS,
  type FeatureDefinition,
  type FeatureFlags,
} from "@/lib/feature-flags";

interface FeatureControlsPanelProps {
  features: FeatureFlags | null;
  featureUpdatingKey: string | null;
  onToggleFeature: (key: keyof FeatureFlags, currentValue: boolean) => void;
}

function FeatureIcon({
  iconName,
  size = 20,
}: {
  iconName: FeatureDefinition["iconName"];
  size?: number;
}) {
  switch (iconName) {
    case "smartphone":
      return <Smartphone size={size} />;
    case "globe":
      return <Globe size={size} />;
    case "presentation":
      return <Sparkles size={size} />;
    case "help-circle":
      return <Gamepad2 size={size} />;
    case "radio":
      return <Radio size={size} />;
    case "swords":
      return <Swords size={size} />;
    case "trophy":
      return <Trophy size={size} />;
    case "bar-chart":
      return <BarChart3 size={size} />;
  }
}

interface SwitchRowProps {
  def: FeatureDefinition;
  isEnabled: boolean;
  isUpdating: boolean;
  isChild?: boolean;
  parentDisabled?: boolean;
  onToggle: (key: keyof FeatureFlags, currentValue: boolean) => void;
}

function SwitchRow({
  def,
  isEnabled,
  isUpdating,
  isChild = false,
  parentDisabled = false,
  onToggle,
}: SwitchRowProps) {
  const effectiveMuted = parentDisabled;

  return (
    <div
      className={`transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isChild ? "py-3.5 px-4 sm:px-5" : "p-5"
      } ${effectiveMuted ? "opacity-65" : ""}`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`${
            isChild ? "w-9 h-9 rounded-xl" : "w-11 h-11 rounded-2xl"
          } flex items-center justify-center shrink-0 border`}
          style={{
            background: isEnabled
              ? "rgba(68, 78, 44, 0.12)"
              : "rgba(122, 28, 46, 0.1)",
            borderColor: isEnabled ? "var(--olive)" : "var(--terra)",
            color: isEnabled ? "var(--olive)" : "var(--terra)",
          }}
        >
          <FeatureIcon iconName={def.iconName} size={isChild ? 16 : 20} />
        </div>

        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4
              className={`font-serif font-bold text-[var(--text)] ${
                isChild ? "text-sm" : "text-base"
              }`}
            >
              {def.name}
            </h4>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-input)] text-[var(--text-mute)]">
              {def.route}
            </span>
            {parentDisabled && (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border"
                style={{
                  background: "rgba(166, 124, 30, 0.12)",
                  color: "var(--gold)",
                  borderColor: "rgba(166, 124, 30, 0.3)",
                }}
              >
                Parent hidden
              </span>
            )}
          </div>

          <p className="text-xs text-[var(--text-dim)] max-w-2xl leading-relaxed">
            {def.description}
          </p>
          <p
            className="text-[11px] font-mono mt-0.5"
            style={{ color: isEnabled ? "var(--olive)" : "var(--terra)" }}
          >
            {isEnabled
              ? `● ${def.userImpact}`
              : "○ Disabled: hidden from end users."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 self-end md:self-center shrink-0">
        <span
          className="text-xs font-mono font-bold px-2.5 py-1 rounded-full border"
          style={
            isEnabled
              ? {
                  background: "rgba(68, 78, 44, 0.12)",
                  color: "var(--olive)",
                  borderColor: "rgba(68, 78, 44, 0.3)",
                }
              : {
                  background: "rgba(181, 58, 58, 0.12)",
                  color: "var(--red)",
                  borderColor: "rgba(181, 58, 58, 0.3)",
                }
          }
        >
          {isEnabled ? "ACTIVE" : "HIDDEN"}
        </span>

        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onToggle(def.key, isEnabled)}
          className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            isEnabled ? "bg-[var(--olive)]" : "bg-neutral-600"
          } ${isUpdating ? "opacity-60 cursor-wait" : ""}`}
          aria-label={`Toggle ${def.name}`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out flex items-center justify-center ${
              isEnabled ? "translate-x-6" : "translate-x-0"
            }`}
          >
            {isUpdating ? (
              <RefreshCw size={12} className="animate-spin text-neutral-600" />
            ) : isEnabled ? (
              <Check size={12} className="text-[var(--olive)] font-bold" />
            ) : (
              <EyeOff size={12} className="text-neutral-500" />
            )}
          </span>
        </button>
      </div>
    </div>
  );
}

type SectionUnit =
  | {
      kind: "named-group";
      label: string;
      route?: string;
      items: FeatureDefinition[];
    }
  | {
      kind: "parent-with-children";
      parent: FeatureDefinition;
      children: FeatureDefinition[];
    }
  | {
      kind: "standalone";
      item: FeatureDefinition;
    };

function buildSectionUnits(defs: FeatureDefinition[]): SectionUnit[] {
  const childrenByParent = new Map<keyof FeatureFlags, FeatureDefinition[]>();
  for (const def of defs) {
    if (def.parentKey) {
      const existing = childrenByParent.get(def.parentKey) || [];
      existing.push(def);
      childrenByParent.set(def.parentKey, existing);
    }
  }

  const units: SectionUnit[] = [];
  const handledGroups = new Set<string>();

  for (const def of defs) {
    if (def.parentKey) continue; // Rendered under its parent

    if (def.groupLabel) {
      if (handledGroups.has(def.groupLabel)) continue;
      handledGroups.add(def.groupLabel);
      const groupItems = defs.filter(
        (d) => !d.parentKey && d.groupLabel === def.groupLabel
      );
      units.push({
        kind: "named-group",
        label: def.groupLabel,
        route: def.groupRoute,
        items: groupItems,
      });
      continue;
    }

    const children = childrenByParent.get(def.key);
    if (children && children.length > 0) {
      units.push({
        kind: "parent-with-children",
        parent: def,
        children,
      });
    } else {
      units.push({
        kind: "standalone",
        item: def,
      });
    }
  }

  return units;
}

export default function FeatureControlsPanel({
  features,
  featureUpdatingKey,
  onToggleFeature,
}: FeatureControlsPanelProps) {
  return (
    <div className="space-y-6">
      {FEATURE_SECTIONS.map((section) => {
        const sectionDefs = FEATURE_DEFINITIONS.filter(
          (d) => d.section === section.id
        );
        if (sectionDefs.length === 0) return null;

        const activeCount = sectionDefs.filter(
          (d) => features?.[d.key] ?? DEFAULT_FEATURE_FLAGS[d.key]
        ).length;
        const units = buildSectionUnits(sectionDefs);

        return (
          <div
            key={section.id}
            className="surface border rounded-2xl overflow-hidden shadow-sm"
            style={{ borderColor: "var(--border-dim)" }}
          >
            {/* Section Header */}
            <div
              className="p-5 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    background: "rgba(68, 78, 44, 0.1)",
                    borderColor: "rgba(68, 78, 44, 0.28)",
                    color: "var(--olive)",
                  }}
                >
                  {section.id === "games" ? (
                    <Gamepad2 size={18} />
                  ) : (
                    <BookOpen size={18} />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3
                      className="font-serif text-base font-bold"
                      style={{ color: "var(--text)" }}
                    >
                      {section.title}
                    </h3>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border"
                      style={{
                        background:
                          activeCount === sectionDefs.length
                            ? "rgba(68, 78, 44, 0.12)"
                            : "rgba(166, 124, 30, 0.12)",
                        color:
                          activeCount === sectionDefs.length
                            ? "var(--olive)"
                            : "var(--gold)",
                        borderColor:
                          activeCount === sectionDefs.length
                            ? "rgba(68, 78, 44, 0.28)"
                            : "rgba(166, 124, 30, 0.3)",
                      }}
                    >
                      {activeCount} / {sectionDefs.length} ACTIVE
                    </span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-mute)" }}>
                    {section.subtitle}
                  </p>
                </div>
              </div>

              <Link
                href={section.route}
                target="_blank"
                className="px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 hover:bg-[var(--bg-input)] transition-colors"
                style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
              >
                <span>{section.routeLabel}</span>
                <ExternalLink size={12} />
              </Link>
            </div>

            {/* Section Body */}
            <div className="divide-y" style={{ borderColor: "var(--border-dim)" }}>
              {units.map((unit) => {
                if (unit.kind === "named-group") {
                  const groupActive = unit.items.filter(
                    (i) => features?.[i.key] ?? DEFAULT_FEATURE_FLAGS[i.key]
                  ).length;

                  return (
                    <div key={`group-${unit.label}`}>
                      <div
                        className="px-5 py-3 flex flex-wrap items-center justify-between gap-2"
                        style={{ background: "var(--bg-input)" }}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="text-xs font-serif font-bold tracking-wide"
                            style={{ color: "var(--text)" }}
                          >
                            {unit.label}
                          </span>
                          {unit.route && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono text-[var(--text-mute)] bg-[var(--bg-card)] border border-[var(--border-dim)]">
                              {unit.route}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-[var(--text-mute)]">
                            · {groupActive}/{unit.items.length} modes active
                          </span>
                        </div>

                        {unit.route && (
                          <Link
                            href={unit.route}
                            target="_blank"
                            className="text-[11px] font-mono font-semibold flex items-center gap-1 hover:underline"
                            style={{ color: "var(--olive)" }}
                          >
                            <span>Open {unit.route}</span>
                            <ExternalLink size={11} />
                          </Link>
                        )}
                      </div>

                      <div
                        className="pl-3 sm:pl-6 border-l-2 ml-4 sm:ml-6 my-2 divide-y"
                        style={{
                          borderColor: "rgba(68, 78, 44, 0.25)",
                        }}
                      >
                        {unit.items.map((def) => (
                          <SwitchRow
                            key={def.key}
                            def={def}
                            isEnabled={features?.[def.key] ?? DEFAULT_FEATURE_FLAGS[def.key]}
                            isUpdating={featureUpdatingKey === def.key}
                            isChild
                            onToggle={onToggleFeature}
                          />
                        ))}
                      </div>
                    </div>
                  );
                }

                if (unit.kind === "parent-with-children") {
                  const parentEnabled = features?.[unit.parent.key] ?? DEFAULT_FEATURE_FLAGS[unit.parent.key];

                  return (
                    <div key={`parent-${unit.parent.key}`}>
                      <SwitchRow
                        def={unit.parent}
                        isEnabled={parentEnabled}
                        isUpdating={featureUpdatingKey === unit.parent.key}
                        onToggle={onToggleFeature}
                      />

                      <div
                        className="pl-3 sm:pl-6 border-l-2 ml-6 sm:ml-10 mb-3 mr-3 sm:mr-5 rounded-r-xl divide-y"
                        style={{
                          borderColor: parentEnabled
                            ? "rgba(68, 78, 44, 0.28)"
                            : "rgba(181, 58, 58, 0.25)",
                          background: "var(--bg-input)",
                        }}
                      >
                        {unit.children.map((child) => (
                          <SwitchRow
                            key={child.key}
                            def={child}
                            isEnabled={features?.[child.key] ?? DEFAULT_FEATURE_FLAGS[child.key]}
                            isUpdating={featureUpdatingKey === child.key}
                            isChild
                            parentDisabled={!parentEnabled}
                            onToggle={onToggleFeature}
                          />
                        ))}
                      </div>
                    </div>
                  );
                }

                return (
                  <SwitchRow
                    key={unit.item.key}
                    def={unit.item}
                    isEnabled={features?.[unit.item.key] ?? DEFAULT_FEATURE_FLAGS[unit.item.key]}
                    isUpdating={featureUpdatingKey === unit.item.key}
                    onToggle={onToggleFeature}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

import React from 'react';
import { FOOD_OBJECTS } from '../game/objects';
import type { FoodObjectDef, StageLevel } from '../game/types';

interface ObjectPickerProps {
  open: boolean;
  currentObjectId: number;
  bestErrorPct: number | null;
  totalCuts: number;
  onSelect: (obj: FoodObjectDef) => void;
  onClose: () => void;
}

const STAGE_META: { stage: StageLevel; title: string; desc: string }[] = [
  { stage: 1, title: '1단계 · 기본', desc: '고정된 물체' },
  { stage: 2, title: '2단계 · 모양', desc: '길쭉·휘어진 모양' },
  { stage: 3, title: '3단계 · 움직임', desc: '구르고 흔들림' },
];

export const ObjectPicker: React.FC<ObjectPickerProps> = ({
  open,
  currentObjectId,
  bestErrorPct,
  totalCuts,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="picker-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="물체 선택"
      onClick={onClose}
    >
      <div className="picker-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="picker-header">
          <div>
            <h2 className="picker-title">물체 고르기</h2>
            <p className="picker-subtitle">
              누적 {totalCuts}회
              {bestErrorPct !== null ? ` · 최고 오차 ${bestErrorPct.toFixed(1)}%` : ''}
            </p>
          </div>
          <button
            id="picker-close-btn"
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>

        <div className="picker-groups">
          {STAGE_META.map(({ stage, title, desc }) => {
            const items = FOOD_OBJECTS.filter((o) => o.stage === stage);
            return (
              <div key={stage} className="picker-group">
                <div className="picker-group-head">
                  <span className="picker-group-title">{title}</span>
                  <span className="picker-group-desc">{desc}</span>
                </div>
                <div className="picker-grid">
                  {items.map((item) => {
                    const active = item.id === currentObjectId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`picker-item ${active ? 'active' : ''}`}
                        onClick={() => onSelect(item)}
                      >
                        <span className="picker-emoji">{item.emoji}</span>
                        <span className="picker-name">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

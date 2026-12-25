import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CuttingBoard } from './components/CuttingBoard';
import { FreeSliceBoard } from './components/FreeSliceBoard';
import { ObjectPicker } from './components/ObjectPicker';
import { RatioBar } from './components/RatioBar';
import { ThreeSliceBoard } from './components/ThreeSliceBoard';
import {
  buildChallengeUrl,
  readChallengeFromUrl,
  sanitizeNickname,
} from './game/challenge';
import {
  buildDaejanggeumShareText,
  computeAverageError,
  createDaejanggeumCourse,
  getRoyalRank,
  type DaejanggeumResultItem,
  type DaejanggeumRound,
} from './game/daejanggeum';
import {
  buildAccuracyEmojiBar,
  buildDailyShareText,
  getDailyPuzzle,
  loadDailyRecord,
  saveDailyRecord,
} from './game/daily';
import {
  MISSIONS,
  countTotalStars,
  evaluateMissionStars,
  formatStars,
  getMissionObject,
  loadMissionProgress,
  saveMissionAttempt,
  type MissionDef,
  type MissionProgressMap,
} from './game/missions';
import { FOOD_OBJECTS, getFoodObjectById, pickRandomObject } from './game/objects';
import { generateResultCard } from './game/resultCard';
import { loadLocalStats, recordCutStat } from './game/stats';
import {
  compareErrors,
  computeErrorPct,
  errorToTenths,
  formatError,
  formatPct,
  getGrade,
  pickRandomTarget,
  tenthsToError,
} from './game/score';
import { isSoundMuted, playResultSound, setSoundMuted } from './game/sound';
import type {
  ChallengePayload,
  CutResult,
  FoodObjectDef,
  ScreenMode,
} from './game/types';

export default function App() {
  // Detect incoming challenge link once on mount
  const initialChallenge = useMemo(() => readChallengeFromUrl(), []);
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), []);
  const [dailyRecord, setDailyRecord] = useState(() => loadDailyRecord(dailyPuzzle.dateKey));
  const [isDailyPlay, setIsDailyPlay] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [localStats, setLocalStats] = useState(() => loadLocalStats());
  const [isNewBest, setIsNewBest] = useState(false);
  const [zenStats, setZenStats] = useState({ pieces: 1, slices: 0 });
  const [zenResetKey, setZenResetKey] = useState(0);
  const [djgCourse, setDjgCourse] = useState<DaejanggeumRound[]>([]);
  const [djgIndex, setDjgIndex] = useState(0);
  const [djgResults, setDjgResults] = useState<DaejanggeumResultItem[]>([]);
  const [djgResetKey, setDjgResetKey] = useState(0);
  const [djgCutDone, setDjgCutDone] = useState(false);
  const [use3D, setUse3D] = useState(true);
  const [missionProgress, setMissionProgress] = useState<MissionProgressMap>(() =>
    loadMissionProgress(),
  );
  const [activeMission, setActiveMission] = useState<MissionDef | null>(null);
  const [missionStars, setMissionStars] = useState<0 | 1 | 2 | 3>(0);
  const [missionResetKey, setMissionResetKey] = useState(0);
  const [missionCutDone, setMissionCutDone] = useState(false);
  const [streak, setStreak] = useState(0);
  const [blindMode, setBlindMode] = useState(false);

  const handleWebGLError = useCallback(() => {
    setUse3D(false);
  }, []);

  const [screen, setScreen] = useState<ScreenMode>(() => {
    if (initialChallenge.present) {
      return initialChallenge.payload ? 'challenge_intro' : 'invalid_challenge';
    }
    return 'home';
  });

  const [incomingChallenge, setIncomingChallenge] = useState<ChallengePayload | null>(
    initialChallenge.payload,
  );

  const [currentObj, setCurrentObj] = useState<FoodObjectDef>(() =>
    initialChallenge.payload
      ? getFoodObjectById(initialChallenge.payload.o)
      : FOOD_OBJECTS[0],
  );

  const [targetLeftPct, setTargetLeftPct] = useState<number>(() =>
    initialChallenge.payload ? initialChallenge.payload.t : 50,
  );

  const [isChallengePlay, setIsChallengePlay] = useState<boolean>(
    Boolean(initialChallenge.payload),
  );

  const [boardResetKey, setBoardResetKey] = useState(0);
  const [cutResult, setCutResult] = useState<CutResult | null>(null);
  const [myErrorPct, setMyErrorPct] = useState<number>(0);
  const [hintMessage, setHintMessage] = useState<string>('');
  const [hintIsError, setHintIsError] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [nickname, setNickname] = useState<string>('');
  const [toast, setToast] = useState<string>('');
  const [cardDataUrl, setCardDataUrl] = useState<string>('');
  const cardBlobRef = useRef<Blob | null>(null);
  const [rematchSeed, setRematchSeed] = useState<{ objId: number; target: number } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const outgoingPayload: ChallengePayload = useMemo(() => {
    if (screen === 'challenge_result' && incomingChallenge && rematchSeed) {
      const nextObj = getFoodObjectById(rematchSeed.objId);
      return {
        v: 1,
        o: nextObj.id,
        t: rematchSeed.target,
        s: nextObj.stage,
        e: errorToTenths(myErrorPct),
        n: sanitizeNickname(nickname),
        r: incomingChallenge.r + 1,
      };
    }
    return {
      v: 1,
      o: currentObj.id,
      t: targetLeftPct,
      s: currentObj.stage,
      e: errorToTenths(myErrorPct),
      n: sanitizeNickname(nickname),
      r: 1,
    };
  }, [
    screen,
    incomingChallenge,
    rematchSeed,
    currentObj,
    targetLeftPct,
    myErrorPct,
    nickname,
  ]);

  const outgoingUrl = useMemo(() => {
    const cleanBase =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://cut-challenge.vercel.app/';
    return buildChallengeUrl(outgoingPayload, cleanBase);
  }, [outgoingPayload]);

  const friendErrorPct = incomingChallenge ? tenthsToError(incomingChallenge.e) : 0;
  const matchOutcome =
    incomingChallenge && screen === 'challenge_result'
      ? compareErrors(myErrorPct, friendErrorPct)
      : undefined;

  // Generate live PNG result card whenever result state updates
  useEffect(() => {
    if ((screen !== 'result' && screen !== 'challenge_result') || !cutResult) {
      return;
    }
    let cancelled = false;
    void generateResultCard({
      obj: currentObj,
      targetLeftPct,
      cutResult,
      errorPct: myErrorPct,
      nickname: sanitizeNickname(nickname),
      challengeUrl: outgoingUrl,
      isChallengeMode: screen === 'challenge_result',
      friendErrorPct: incomingChallenge ? friendErrorPct : undefined,
      outcome: matchOutcome,
    }).then((card) => {
      if (cancelled) return;
      setCardDataUrl(card.dataUrl);
      cardBlobRef.current = card.blob;
    });
    return () => {
      cancelled = true;
    };
  }, [
    screen,
    cutResult,
    currentObj,
    targetLeftPct,
    myErrorPct,
    nickname,
    outgoingUrl,
    incomingChallenge,
    friendErrorPct,
    matchOutcome,
  ]);

  const clearChallengeQuery = () => {
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const startHomeCut = () => {
    setIsDailyPlay(false);
    setIsChallengePlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setCutResult(null);
    setHintMessage('원하는 위치로 스와이프해 자르세요');
    setHintIsError(false);
    setBoardResetKey((k) => k + 1);
    setScreen('play');
  };

  const startDailyChallenge = () => {
    clearChallengeQuery();
    setIsDailyPlay(true);
    setIsChallengePlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setCurrentObj(dailyPuzzle.obj);
    setTargetLeftPct(dailyPuzzle.targetLeftPct);
    setCutResult(null);
    setHintMessage(
      dailyPuzzle.obj.stage === 3
        ? `오늘의 데일리 #${dailyPuzzle.puzzleNumber} · 타이밍을 맞춰 그어보세요!`
        : `오늘의 데일리 #${dailyPuzzle.puzzleNumber} · 스와이프해 자르세요`,
    );
    setHintIsError(false);
    setBoardResetKey((k) => k + 1);
    setScreen('play');
  };

  const startAcceptChallenge = () => {
    if (!incomingChallenge) return;
    setIsDailyPlay(false);
    setIsChallengePlay(true);
    setCurrentObj(getFoodObjectById(incomingChallenge.o));
    setTargetLeftPct(incomingChallenge.t);
    setCutResult(null);
    setHintMessage('기회는 단 1번! 신중하게 그어보세요');
    setHintIsError(false);
    setBoardResetKey((k) => k + 1);
    setScreen('play');
  };

  const handleRetrySame = () => {
    setCutResult(null);
    setHintMessage(
      currentObj.stage === 3
        ? '움직임을 보고 다시 한 번 그어보세요!'
        : '다시 한 번 스와이프해 보세요',
    );
    setHintIsError(false);
    setBoardResetKey((k) => k + 1);
    setScreen('play');
  };

  const handleNewRandomGame = () => {
    clearChallengeQuery();
    const nextObj = pickRandomObject(currentObj.id);
    const nextTarget = pickRandomTarget('normal');
    setIsDailyPlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setIsChallengePlay(false);
    setCurrentObj(nextObj);
    setTargetLeftPct(nextTarget);
    setCutResult(null);
    setHintMessage(
      nextObj.stage === 3
        ? '움직이는 물체! 타이밍을 맞춰 그어보세요'
        : '원하는 위치로 스와이프해 자르세요',
    );
    setHintIsError(false);
    setBoardResetKey((k) => k + 1);
    setScreen('play');
  };

  const handleGoHome = () => {
    clearChallengeQuery();
    setIsDailyPlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setIsChallengePlay(false);
    setCurrentObj(FOOD_OBJECTS[0]);
    setTargetLeftPct(50);
    setCutResult(null);
    setHintMessage('');
    setBoardResetKey((k) => k + 1);
    setScreen('home');
  };

  const handleZenStatsChange = useCallback((pieces: number, slices: number) => {
    setZenStats({ pieces, slices });
  }, []);

  const startZenMode = () => {
    clearChallengeQuery();
    setIsDailyPlay(false);
    setIsChallengePlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setZenStats({ pieces: 1, slices: 0 });
    setZenResetKey((k) => k + 1);
    setScreen('zen');
  };

  const handleZenNewObject = () => {
    const nextObj = pickRandomObject(currentObj.id);
    setCurrentObj(nextObj);
    setZenStats({ pieces: 1, slices: 0 });
    setZenResetKey((k) => k + 1);
  };

  const startDaejanggeum = () => {
    clearChallengeQuery();
    const course = createDaejanggeumCourse();
    setIsDailyPlay(false);
    setIsChallengePlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setDjgCourse(course);
    setDjgIndex(0);
    setDjgResults([]);
    setDjgCutDone(false);
    setCurrentObj(course[0].obj);
    setTargetLeftPct(course[0].targetLeftPct);
    setHintMessage('어명이오! 첫 번째 식재료를 정갈히 썰어보시오');
    setHintIsError(false);
    setDjgResetKey((k) => k + 1);
    setScreen('daejanggeum_play');
  };

  const handleDjgCutComplete = (result: CutResult) => {
    const round = djgCourse[djgIndex];
    if (!round) return;
    const err = computeErrorPct(result.leftPct, round.targetLeftPct);
    setDjgCutDone(true);
    setHintMessage(`오차 ${formatError(err)} · ${formatPct(result.leftPct)} : ${formatPct(result.rightPct)}`);
    setHintIsError(false);

    if (err === 0 || err <= 0.5) playResultSound('perfect');
    else if (err <= 2.0) playResultSound('good');
    else if (err <= 5.0) playResultSound('ok');
    else playResultSound('miss');

    const updated = [
      ...djgResults,
      {
        round,
        errorPct: err,
        leftPct: result.leftPct,
        rightPct: result.rightPct,
      },
    ];
    setDjgResults(updated);

    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      if (djgIndex + 1 < djgCourse.length) {
        const nextIdx = djgIndex + 1;
        const nextRound = djgCourse[nextIdx];
        setDjgIndex(nextIdx);
        setDjgCutDone(false);
        setCurrentObj(nextRound.obj);
        setTargetLeftPct(nextRound.targetLeftPct);
        setHintMessage(
          nextRound.stage === 3
            ? '최종 시험! 움직이는 식재료를 정확히 베시오'
            : `${nextRound.courseLabel} · 신중히 그어보시오`,
        );
        setHintIsError(false);
        setDjgResetKey((k) => k + 1);
      } else {
        setDjgCutDone(false);
        setScreen('daejanggeum_result');
      }
    }, 1150);
  };

  const copyDaejanggeumShare = async () => {
    const cleanBase =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://cut-challenge.vercel.app';
    const text = buildDaejanggeumShareText(djgResults, cleanBase);
    await copyTextWithFallback(text, '수라간 품계 결과를 복사했어요');
  };

  const openMissionList = () => {
    clearChallengeQuery();
    setIsDailyPlay(false);
    setIsChallengePlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setScreen('mission_list');
  };

  const startMission = (mission: MissionDef) => {
    const obj = getMissionObject(mission);
    setActiveMission(mission);
    setCurrentObj(obj);
    setTargetLeftPct(mission.targetLeftPct);
    setCutResult(null);
    setMissionCutDone(false);
    setHintMessage(`별 1개: 오차 ${mission.passError.toFixed(1)}% 이하 · 별 3개: ${mission.star3Error.toFixed(1)}% 이하`);
    setHintIsError(false);
    setMissionResetKey((k) => k + 1);
    setScreen('mission_play');
  };

  const handleMissionCutComplete = (result: CutResult) => {
    if (!activeMission) return;
    const err = computeErrorPct(result.leftPct, activeMission.targetLeftPct);
    const stars = evaluateMissionStars(activeMission, err);
    setCutResult(result);
    setMyErrorPct(err);
    setMissionStars(stars);
    setMissionCutDone(true);
    setMissionProgress(saveMissionAttempt(activeMission.id, stars, err));
    setHintMessage(`오차 ${formatError(err)} · ${formatStars(stars)}`);
    setHintIsError(false);

    if (stars === 3) playResultSound('perfect');
    else if (stars === 2) playResultSound('good');
    else if (stars === 1) playResultSound('ok');
    else playResultSound('miss');

    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      setScreen('mission_result');
    }, 1150);
  };

  const handleSelectObject = (obj: FoodObjectDef) => {
    clearChallengeQuery();
    setPickerOpen(false);
    setIsDailyPlay(false);
    setIsChallengePlay(false);
    setIncomingChallenge(null);
    setRematchSeed(null);
    setCurrentObj(obj);
    if (screen === 'zen') {
      setZenStats({ pieces: 1, slices: 0 });
      setZenResetKey((k) => k + 1);
      return;
    }
    setTargetLeftPct(pickRandomTarget('normal'));
    setCutResult(null);
    setIsNewBest(false);
    setHintMessage(
      obj.stage === 3
        ? '움직이는 물체! 타이밍을 맞춰 그어보세요'
        : '원하는 위치로 스와이프해 자르세요',
    );
    setHintIsError(false);
    setBoardResetKey((k) => k + 1);
    setScreen('play');
  };

  const handleCutComplete = (result: CutResult) => {
    const err = computeErrorPct(result.leftPct, targetLeftPct);
    const statRes = recordCutStat(err);
    setLocalStats(statRes.stats);
    setIsNewBest(statRes.isNewBest && statRes.stats.totalCuts > 1);
    setStreak((prev) => (err <= 3.0 ? prev + 1 : 0));
    setCutResult(result);
    setMyErrorPct(err);
    setHintMessage(`${formatPct(result.leftPct)} : ${formatPct(result.rightPct)}`);
    setHintIsError(false);

    if (isDailyPlay && !dailyRecord) {
      const record = {
        dateKey: dailyPuzzle.dateKey,
        puzzleNumber: dailyPuzzle.puzzleNumber,
        errorPct: err,
        leftPct: result.leftPct,
        rightPct: result.rightPct,
      };
      saveDailyRecord(record);
      setDailyRecord(record);
    }

    if (err === 0 || err <= 0.5) playResultSound('perfect');
    else if (err <= 2.0) playResultSound('good');
    else if (err <= 5.0) playResultSound('ok');
    else playResultSound('miss');

    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      if (isChallengePlay && incomingChallenge) {
        const nextObj = pickRandomObject(currentObj.id);
        setRematchSeed({
          objId: nextObj.id,
          target: pickRandomTarget('normal'),
        });
        setScreen('challenge_result');
      } else {
        setScreen('result');
      }
    }, 1150);
  };

  const handleInvalidCut = (reason: string) => {
    setHintMessage(reason);
    setHintIsError(true);
  };

  const copyTextWithFallback = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast(successMsg);
    }
  };

  const copyLink = async () => {
    await copyTextWithFallback(outgoingUrl, '도전장 링크가 복사됐어요');
  };

  const copyDailyEmoji = async () => {
    const cleanBase =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://cut-challenge.vercel.app';
    const text = buildDailyShareText(dailyPuzzle, myErrorPct, cleanBase);
    await copyTextWithFallback(text, '데일리 이모지 결과를 복사했어요');
  };

  const downloadCard = () => {
    if (!cardDataUrl) return;
    const link = document.createElement('a');
    link.href = cardDataUrl;
    link.download = `cut-challenge-${currentObj.slug}-${errorToTenths(myErrorPct)}.png`;
    link.click();
    showToast('결과 카드를 저장했어요');
  };

  const shareChallenge = async () => {
    const shareTitle = 'Cut & Challenge';
    const targetRight = 100 - targetLeftPct;
    const nickPrefix = sanitizeNickname(nickname) ? `${sanitizeNickname(nickname)}님 ` : '친구 ';
    const shareText = `${currentObj.emoji} ${targetLeftPct}:${targetRight} · ${nickPrefix}오차 ${formatError(myErrorPct)}. 이길 수 있어요?`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        const blob = cardBlobRef.current;
        if (blob && typeof File !== 'undefined') {
          const file = new File([blob], 'cut-challenge.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: shareTitle,
              text: shareText,
              url: outgoingUrl,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: outgoingUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    await copyLink();
  };

  const grade = getGrade(myErrorPct);
  const friendDisplay = incomingChallenge?.n ?? '친구';
  const targetRightPct = 100 - targetLeftPct;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <button
          id="brand-home-btn"
          type="button"
          className="brand-mark"
          onClick={handleGoHome}
          aria-label="처음 화면으로"
        >
          <span className="brand-dot" />
          <span className="brand-text">Cut &amp; Challenge</span>
        </button>

        <div className="top-actions">
          {screen !== 'invalid_challenge' && (
            <button
              id="stage-picker-btn"
              type="button"
              className="stage-chip stage-chip-btn"
              onClick={() => setPickerOpen(true)}
              aria-label="물체 고르기 열기"
            >
              {isChallengePlay && incomingChallenge
                ? `${incomingChallenge.r}번째 대결`
                : `${currentObj.stage}단계 · ${currentObj.name} ▾`}
            </button>
          )}
          {screen !== 'zen' && screen !== 'invalid_challenge' && (
            <button
              id="mode-3d-toggle-btn"
              type="button"
              className={`mode-toggle-btn ${use3D ? 'active' : ''}`}
              onClick={() => setUse3D((v) => !v)}
              aria-label={use3D ? '2.5D 모드로 전환' : '3D 모드로 전환'}
              title={use3D ? '진짜 3D 모드 켜짐' : '2.5D 모드 켜짐'}
            >
              {use3D ? '3D' : '2.5D'}
            </button>
          )}
          <button
            id="sound-toggle-btn"
            type="button"
            className="icon-btn"
            onClick={toggleSound}
            aria-label={muted ? '소리 켜기' : '소리 끄기'}
            title={muted ? '소리 켜기' : '소리 끄기'}
          >
            {muted ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* 2-1. 첫 화면 */}
      {screen === 'home' && (
        <main className="screen-main">
          <div className="ratio-header">
            <span className="ratio-kicker">오늘의 물체 · 목표 비율</span>
            <h1 className="ratio-pill" style={{ margin: 0 }}>
              <span>{targetLeftPct}</span>
              <span className="ratio-colon">:</span>
              <span>{targetRightPct}</span>
            </h1>
          </div>

          {use3D ? (
            <ThreeSliceBoard
              obj={currentObj}
              interactive={false}
              resetKey={`home-${currentObj.id}`}
              onWebGLError={handleWebGLError}
              height={360}
            />
          ) : (
            <CuttingBoard
              obj={currentObj}
              interactive={false}
              resetKey={`home-${currentObj.id}`}
              height={360}
            />
          )}

          <button
            id="start-cut-btn"
            type="button"
            className="btn-primary"
            onClick={startHomeCut}
          >
            자르기 시작
          </button>

          <button
            id="daily-challenge-btn"
            type="button"
            className="daily-entry-btn"
            onClick={startDailyChallenge}
          >
            <span>
              {dailyPuzzle.obj.emoji} 오늘의 데일리 #{dailyPuzzle.puzzleNumber} ({dailyPuzzle.displayDate})
            </span>
            <span className="daily-entry-tag">
              {dailyRecord ? `완료 · ${formatError(dailyRecord.errorPct)}` : `${dailyPuzzle.targetLeftPct}:${100 - dailyPuzzle.targetLeftPct} 도전`}
            </span>
          </button>

          <button
            id="zen-mode-btn"
            type="button"
            className="zen-entry-btn"
            onClick={startZenMode}
          >
            <span>💥 스트레스 해소 · 무한 썰기</span>
            <span className="zen-entry-tag">점수 없음</span>
          </button>

          <button
            id="djg-mode-btn"
            type="button"
            className="djg-entry-btn"
            onClick={startDaejanggeum}
          >
            <span>👑 대장금 모드 · 수라간 3연속 시험</span>
            <span className="djg-entry-tag">품계 판정</span>
          </button>

          <button
            id="mission-mode-btn"
            type="button"
            className="mission-entry-btn"
            onClick={openMissionList}
          >
            <span>🎯 미션 모드 · 6개 단계 도전</span>
            <span className="mission-entry-tag">
              ★ {countTotalStars(missionProgress).earned} / {countTotalStars(missionProgress).max}
            </span>
          </button>

          <p className="home-caption">설치·가입 없이 바로 해요</p>
        </main>
      )}

      {/* 2-4. 도전장 받은 사람 화면 */}
      {screen === 'challenge_intro' && incomingChallenge && (
        <main className="screen-main">
          <section className="challenge-banner">
            <span className="challenge-round-tag">
              {incomingChallenge.r > 1 ? `복수전 ${incomingChallenge.r}라운드` : '도전장 도착'}
            </span>
            <h1 className="challenge-headline">
              {friendDisplay} 오차 <span className="tabular">{formatError(friendErrorPct)}</span>.<br />
              이길 수 있어요?
            </h1>
            <div className="ratio-pill" style={{ fontSize: '24px', padding: '7px 22px' }}>
              <span>{targetLeftPct}</span>
              <span className="ratio-colon">:</span>
              <span>{targetRightPct}</span>
            </div>
          </section>

          {use3D ? (
            <ThreeSliceBoard
              obj={currentObj}
              interactive={false}
              resetKey={`intro-${incomingChallenge.o}-${incomingChallenge.t}`}
              onWebGLError={handleWebGLError}
              height={320}
            />
          ) : (
            <CuttingBoard
              obj={currentObj}
              interactive={false}
              resetKey={`intro-${incomingChallenge.o}-${incomingChallenge.t}`}
              height={320}
            />
          )}

          <button
            id="accept-challenge-btn"
            type="button"
            className="btn-primary"
            onClick={startAcceptChallenge}
          >
            도전하기
          </button>

          <p className="home-caption">같은 물체 · 같은 비율 · 기회 1번</p>
        </main>
      )}

      {/* Invalid Challenge Fallback */}
      {screen === 'invalid_challenge' && (
        <main className="screen-main" style={{ justifyContent: 'center' }}>
          <section className="surface-card" style={{ padding: '32px 24px', gap: '16px' }}>
            <div style={{ fontSize: '42px' }}>⚠️</div>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 900 }}>
              잘못된 도전장이에요
            </h1>
            <p style={{ margin: 0, textAlign: 'center', color: 'var(--ink-muted)', fontSize: '15px', lineHeight: 1.5 }}>
              링크가 손상되었거나 값이 변경되었어요.
              <br />
              새 게임으로 바로 시작해 보세요!
            </p>
            <button
              id="invalid-new-game-btn"
              type="button"
              className="btn-primary"
              onClick={handleNewRandomGame}
            >
              새 게임 하기
            </button>
          </section>
        </main>
      )}

      {/* 2-2. 플레이 화면 */}
      {screen === 'play' && (
        <main className="screen-main">
          <div className="ratio-header">
            <div className="object-title-row" style={{ flexWrap: 'wrap' }}>
              <span>{currentObj.emoji}</span>
              <span>{currentObj.name}</span>
              <span
                className={`attempt-chip ${isChallengePlay ? '' : 'solo'}`}
              >
                {isChallengePlay ? '기회 1번' : '연습 · 무제한'}
              </span>
              {streak >= 2 && (
                <span className="streak-chip">🔥 {streak}연속</span>
              )}
              {!isChallengePlay && (
                <button
                  id="blind-toggle-btn"
                  type="button"
                  className={`blind-toggle-btn ${blindMode ? 'active' : ''}`}
                  onClick={() => setBlindMode((v) => !v)}
                >
                  {blindMode ? '🙈 가리기 켜짐' : '👀 눈 감고 썰기'}
                </button>
              )}
            </div>
            <h1 className="ratio-pill" style={{ margin: 0 }}>
              <span>{targetLeftPct}</span>
              <span className="ratio-colon">:</span>
              <span>{targetRightPct}</span>
            </h1>
          </div>

          <div className="play-stage-relative">
            {use3D ? (
              <ThreeSliceBoard
                key={`3d-${boardResetKey}`}
                obj={currentObj}
                interactive={!cutResult}
                resetKey={boardResetKey}
                targetLeftPct={targetLeftPct}
                onCutComplete={handleCutComplete}
                onInvalidCut={handleInvalidCut}
                onWebGLError={handleWebGLError}
                height={390}
              />
            ) : (
              <CuttingBoard
                key={`2d-${boardResetKey}`}
                obj={currentObj}
                interactive={!cutResult}
                resetKey={boardResetKey}
                targetLeftPct={targetLeftPct}
                onCutComplete={handleCutComplete}
                onInvalidCut={handleInvalidCut}
                height={390}
              />
            )}

            {blindMode && !cutResult && !isChallengePlay && (
              <div className="blind-veil" aria-hidden="true">
                <span className="blind-veil-emoji">🙈</span>
                <span className="blind-veil-text">감각만으로 {targetLeftPct} : {targetRightPct} 그어보세요!</span>
              </div>
            )}
          </div>

          <div className={`hint-line ${hintIsError ? 'error' : ''}`}>
            {hintMessage}
          </div>
        </main>
      )}

      {/* 2-3. 결과 화면 (혼자 하기 / 데일리) */}
      {screen === 'result' && cutResult && (
        <main className="screen-main">
          <section className="surface-card">
            <span className="error-hero-label">
              {isDailyPlay
                ? `데일리 #${dailyPuzzle.puzzleNumber} · `
                : ''}
              {currentObj.emoji} {currentObj.name} · 목표 {targetLeftPct} : {targetRightPct}
            </span>
            <h1 className="error-hero-value">오차 {formatError(myErrorPct)}</h1>
            <div className="badge-row">
              <span
                className="grade-badge"
                style={{ color: grade.color, background: grade.bg }}
              >
                {grade.label}
              </span>
              {isNewBest && (
                <span className="best-record-badge">새 최고 기록!</span>
              )}
              {streak >= 2 && (
                <span className="streak-chip">🔥 {streak}연속 정확</span>
              )}
            </div>
            {isDailyPlay && (
              <div className="daily-emoji-bar" aria-label="데일리 정확도 이모지">
                {buildAccuracyEmojiBar(myErrorPct)}
              </div>
            )}
            <RatioBar
              targetLeftPct={targetLeftPct}
              actualLeftPct={cutResult.leftPct}
            />

            {cardDataUrl && (
              <div className="card-preview-wrap">
                <img src={cardDataUrl} alt="도전장 결과 카드 미리보기" />
              </div>
            )}

            <div className="nickname-row">
              <input
                id="nickname-input"
                type="text"
                className="nickname-input"
                maxLength={8}
                placeholder="내 별명 (선택, 최대 8자)"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>
          </section>

          <div className="btn-secondary-row">
            <button
              id="other-object-btn"
              type="button"
              className="btn-secondary"
              onClick={handleNewRandomGame}
            >
              다른 물체
            </button>
            <button
              id="retry-btn"
              type="button"
              className="btn-secondary"
              onClick={handleRetrySame}
            >
              다시 자르기
            </button>
          </div>

          <button
            id="send-challenge-btn"
            type="button"
            className="btn-primary"
            onClick={() => void shareChallenge()}
          >
            친구에게 도전장 보내기
          </button>

          <div className="share-extra-row">
            {isDailyPlay && (
              <button
                id="copy-daily-emoji-btn"
                type="button"
                className="text-link-btn"
                onClick={() => void copyDailyEmoji()}
              >
                이모지 복사
              </button>
            )}
            <button type="button" className="text-link-btn" onClick={() => void copyLink()}>
              링크만 복사
            </button>
            <button type="button" className="text-link-btn" onClick={downloadCard}>
              이미지 저장
            </button>
          </div>
        </main>
      )}

      {/* 2-4. 대결 결과 화면 */}
      {screen === 'challenge_result' && incomingChallenge && cutResult && matchOutcome && (
        <main className="screen-main">
          <section className="surface-card">
            <h1 className={`outcome-stamp ${matchOutcome}`} style={{ margin: 0 }}>
              {matchOutcome === 'win'
                ? '승리!'
                : matchOutcome === 'lose'
                  ? '패배'
                  : '무승부!'}
            </h1>

            <div className="versus-grid">
              <div className={`versus-box ${matchOutcome === 'win' ? 'winner' : ''}`}>
                <span className="versus-label">나</span>
                <span className="versus-score">{formatError(myErrorPct)}</span>
              </div>
              <span className="versus-vs">VS</span>
              <div className={`versus-box ${matchOutcome === 'lose' ? 'winner' : ''}`}>
                <span className="versus-label">{friendDisplay}</span>
                <span className="versus-score">{formatError(friendErrorPct)}</span>
              </div>
            </div>

            <RatioBar
              targetLeftPct={targetLeftPct}
              actualLeftPct={cutResult.leftPct}
            />

            {cardDataUrl && (
              <div className="card-preview-wrap">
                <img src={cardDataUrl} alt="대결 결과 카드 미리보기" />
              </div>
            )}

            <div className="nickname-row">
              <input
                id="rematch-nickname-input"
                type="text"
                className="nickname-input"
                maxLength={8}
                placeholder="내 별명 (선택, 최대 8자)"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>
          </section>

          <button
            id="rematch-btn"
            type="button"
            className="btn-primary"
            onClick={() => void shareChallenge()}
          >
            복수전 도전장 보내기
          </button>

          <div className="share-extra-row">
            <button type="button" className="text-link-btn" onClick={() => void copyLink()}>
              링크만 복사
            </button>
            <button type="button" className="text-link-btn" onClick={downloadCard}>
              이미지 저장
            </button>
          </div>

          <button
            id="new-game-btn"
            type="button"
            className="btn-ghost-full"
            onClick={handleNewRandomGame}
          >
            새 게임 하기
          </button>
        </main>
      )}

      {/* 스트레스 해소 · 무한 썰기 모드 */}
      {screen === 'zen' && (
        <main className="screen-main">
          <div className="ratio-header">
            <span className="ratio-kicker">
              {currentObj.emoji} {currentObj.name} · 마음껏 그어서 잘게 썰어요
            </span>
            <div className="zen-stats-row">
              <span className="zen-stat-pill">칼질 {zenStats.slices}회</span>
              <span className="zen-stat-pill soft">{zenStats.pieces}조각</span>
            </div>
          </div>

          <FreeSliceBoard
            obj={currentObj}
            resetKey={zenResetKey}
            onStatsChange={handleZenStatsChange}
            height={400}
          />

          <button
            id="zen-new-object-btn"
            type="button"
            className="btn-primary"
            onClick={handleZenNewObject}
          >
            새 물체 올리기
          </button>

          <div className="btn-secondary-row">
            <button
              id="zen-pick-btn"
              type="button"
              className="btn-secondary"
              onClick={() => setPickerOpen(true)}
            >
              물체 고르기
            </button>
            <button
              id="zen-back-btn"
              type="button"
              className="btn-secondary"
              onClick={handleGoHome}
            >
              대결 모드로
            </button>
          </div>
        </main>
      )}

      {/* 대장금 모드 · 수라간 3연속 시험 */}
      {screen === 'daejanggeum_play' && djgCourse[djgIndex] && (
        <main className="screen-main">
          <div className="djg-progress-row">
            {djgCourse.map((c, idx) => {
              const cls =
                idx < djgIndex ? 'done' : idx === djgIndex ? 'active' : '';
              return (
                <span key={c.courseLabel} className={`djg-step-pip ${cls}`}>
                  {idx + 1}과 {idx < djgIndex ? '✓' : ''}
                </span>
              );
            })}
          </div>

          <div className="ratio-header">
            <span className="ratio-kicker">
              {djgCourse[djgIndex].courseLabel} · {djgCourse[djgIndex].obj.emoji}{' '}
              {djgCourse[djgIndex].obj.name}
            </span>
            <h1 className="ratio-pill" style={{ margin: 0 }}>
              <span>{djgCourse[djgIndex].targetLeftPct}</span>
              <span className="ratio-colon">:</span>
              <span>{100 - djgCourse[djgIndex].targetLeftPct}</span>
            </h1>
          </div>

          {use3D ? (
            <ThreeSliceBoard
              key={`djg3d-${djgResetKey}`}
              obj={djgCourse[djgIndex].obj}
              interactive={!djgCutDone}
              resetKey={`djg-${djgResetKey}`}
              targetLeftPct={djgCourse[djgIndex].targetLeftPct}
              onCutComplete={handleDjgCutComplete}
              onInvalidCut={handleInvalidCut}
              onWebGLError={handleWebGLError}
              height={380}
            />
          ) : (
            <CuttingBoard
              key={`djg2d-${djgResetKey}`}
              obj={djgCourse[djgIndex].obj}
              interactive={!djgCutDone}
              resetKey={`djg-${djgResetKey}`}
              targetLeftPct={djgCourse[djgIndex].targetLeftPct}
              onCutComplete={handleDjgCutComplete}
              onInvalidCut={handleInvalidCut}
              height={380}
            />
          )}

          <div className={`hint-line ${hintIsError ? 'error' : ''}`}>
            {hintMessage}
          </div>
        </main>
      )}

      {/* 대장금 모드 품계 결과 */}
      {screen === 'daejanggeum_result' && djgResults.length > 0 && (() => {
        const avg = computeAverageError(djgResults);
        const rank = getRoyalRank(avg);
        return (
          <main className="screen-main">
            <section className="djg-rank-card">
              <span className="ratio-kicker">수라간 3연속 시험 결과</span>
              <div className="djg-rank-emoji">{rank.emoji}</div>
              <h1 className="djg-rank-title" style={{ color: rank.color }}>
                {rank.title}
              </h1>
              <span
                className="grade-badge tabular"
                style={{ color: rank.color, background: rank.bg }}
              >
                평균 오차 {formatError(avg)}
              </span>
              <p className="djg-rank-comment">{rank.comment}</p>

              <div className="djg-round-list">
                {djgResults.map((item, idx) => (
                  <div key={item.round.courseLabel} className="djg-round-item">
                    <span>
                      {idx + 1}과 · {item.round.obj.emoji} {item.round.obj.name}
                    </span>
                    <span className="tabular">
                      {item.round.targetLeftPct}:{100 - item.round.targetLeftPct} · 오차{' '}
                      <strong>{formatError(item.errorPct)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <button
              id="djg-share-btn"
              type="button"
              className="btn-primary"
              onClick={() => void copyDaejanggeumShare()}
            >
              품계 결과 복사해 자랑하기
            </button>

            <div className="btn-secondary-row">
              <button
                id="djg-retry-btn"
                type="button"
                className="btn-secondary"
                onClick={startDaejanggeum}
              >
                다시 응시하기
              </button>
              <button
                id="djg-home-btn"
                type="button"
                className="btn-secondary"
                onClick={handleGoHome}
              >
                홈으로
              </button>
            </div>
          </main>
        );
      })()}

      {/* 미션 모드 · 목록 */}
      {screen === 'mission_list' && (() => {
        const totals = countTotalStars(missionProgress);
        return (
          <main className="screen-main">
            <div className="ratio-header">
              <span className="ratio-kicker">6개 미션 · 별 3개에 도전해 보세요</span>
              <h1 className="ratio-pill" style={{ margin: 0, fontSize: '24px' }}>
                <span>★ {totals.earned}</span>
                <span className="ratio-colon">/</span>
                <span>{totals.max}</span>
              </h1>
            </div>

            <div className="mission-list-grid">
              {MISSIONS.map((mission) => {
                const obj = getMissionObject(mission);
                const prog = missionProgress[mission.id];
                const stars = prog?.stars ?? 0;
                return (
                  <button
                    key={mission.id}
                    type="button"
                    className={`mission-card ${stars > 0 ? 'cleared' : ''}`}
                    onClick={() => startMission(mission)}
                  >
                    <div className="mission-card-left">
                      <span className="mission-card-emoji">{obj.emoji}</span>
                      <div className="mission-card-meta">
                        <span className="mission-card-title">
                          {mission.id}. {mission.title}
                        </span>
                        <span className="mission-card-desc">{mission.desc}</span>
                      </div>
                    </div>
                    <div className="mission-card-right">
                      <span className="mission-stars">{formatStars(stars)}</span>
                      <span className="mission-ratio-tag">
                        {mission.targetLeftPct}:{100 - mission.targetLeftPct}
                        {prog ? ` · ${formatError(prog.bestErrorPct)}` : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              id="mission-back-home-btn"
              type="button"
              className="btn-ghost-full"
              onClick={handleGoHome}
            >
              홈으로 돌아가기
            </button>
          </main>
        );
      })()}

      {/* 미션 모드 · 플레이 */}
      {screen === 'mission_play' && activeMission && (
        <main className="screen-main">
          <div className="ratio-header">
            <span className="ratio-kicker">
              미션 {activeMission.id} · {activeMission.title}
            </span>
            <h1 className="ratio-pill" style={{ margin: 0 }}>
              <span>{activeMission.targetLeftPct}</span>
              <span className="ratio-colon">:</span>
              <span>{100 - activeMission.targetLeftPct}</span>
            </h1>
          </div>

          {use3D ? (
            <ThreeSliceBoard
              key={`m3d-${missionResetKey}`}
              obj={getMissionObject(activeMission)}
              interactive={!missionCutDone}
              resetKey={`m-${missionResetKey}`}
              targetLeftPct={activeMission.targetLeftPct}
              onCutComplete={handleMissionCutComplete}
              onInvalidCut={handleInvalidCut}
              onWebGLError={handleWebGLError}
              height={380}
            />
          ) : (
            <CuttingBoard
              key={`m2d-${missionResetKey}`}
              obj={getMissionObject(activeMission)}
              interactive={!missionCutDone}
              resetKey={`m-${missionResetKey}`}
              targetLeftPct={activeMission.targetLeftPct}
              onCutComplete={handleMissionCutComplete}
              onInvalidCut={handleInvalidCut}
              height={380}
            />
          )}

          <div className={`hint-line ${hintIsError ? 'error' : ''}`}>
            {hintMessage}
          </div>
        </main>
      )}

      {/* 미션 모드 · 결과 */}
      {screen === 'mission_result' && activeMission && cutResult && (() => {
        const nextMission = MISSIONS.find((m) => m.id === activeMission.id + 1);
        const passed = missionStars > 0;
        return (
          <main className="screen-main">
            <section className="surface-card">
              <span className="ratio-kicker">
                미션 {activeMission.id} · {activeMission.title}
              </span>
              <div className="mission-stars-hero" aria-label={`별 ${missionStars}개`}>
                {formatStars(missionStars)}
              </div>
              <h1 className="error-hero-value">오차 {formatError(myErrorPct)}</h1>
              <span
                className="grade-badge"
                style={{
                  color: passed ? '#1b6d3f' : '#a83232',
                  background: passed ? '#e1f5e9' : '#fce6e6',
                }}
              >
                {missionStars === 3
                  ? '완벽 클리어!'
                  : passed
                    ? `미션 통과! (★3 기준 ${activeMission.star3Error.toFixed(1)}%)`
                    : `아쉬워요 (통과 기준 ${activeMission.passError.toFixed(1)}% 이하)`}
              </span>
              <RatioBar
                targetLeftPct={activeMission.targetLeftPct}
                actualLeftPct={cutResult.leftPct}
              />
            </section>

            {passed && nextMission ? (
              <button
                id="mission-next-btn"
                type="button"
                className="btn-primary"
                onClick={() => startMission(nextMission)}
              >
                다음 미션 도전 ({nextMission.title})
              </button>
            ) : (
              <button
                id="mission-retry-btn"
                type="button"
                className="btn-primary"
                onClick={() => startMission(activeMission)}
              >
                다시 도전하기
              </button>
            )}

            <div className="btn-secondary-row">
              <button
                type="button"
                className="btn-secondary"
                onClick={openMissionList}
              >
                미션 목록
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => startMission(activeMission)}
              >
                별 다시 노리기
              </button>
            </div>
          </main>
        );
      })()}

      <ObjectPicker
        open={pickerOpen}
        currentObjectId={currentObj.id}
        bestErrorPct={localStats.bestErrorPct}
        totalCuts={localStats.totalCuts}
        onSelect={handleSelectObject}
        onClose={() => setPickerOpen(false)}
      />

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

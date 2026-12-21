// クイズ → 回答・実機操作。答えと操作箇所は確定するまで出さない。

import { useEffect, useState } from 'react';
import { useApp } from '../app-context';
import { CameraDiagram } from '../components/CameraDiagram';
import { ControlChips, ControlPanel, ControlText, useControlPanel } from '../components/Controls';
import { Photo } from '../components/Photo';
import { StepList } from '../components/StepList';
import { Empty, Icon, TopBar, Verdict } from '../components/ui';
import { categoryLabel, DIFFICULTY_LABEL } from '../domain/categories';
import { controlsIn, safeQuestionControls } from '../domain/controls';
import { recordResult } from '../domain/session';
import type { HandsOn } from '../domain/types';
import { navigate } from '../router';
import { useProgress } from '../store/progress';

export function Quiz() {
  const { session, setSession, questionById } = useApp();
  const { recordAnswer, recordHandsOn, progress } = useProgress();
  const [selected, setSelected] = useState<string | null>(null);
  const [answered, setAnswered] = useState<{ optionId: string; correct: boolean } | null>(null);
  const [handsOn, setHandsOn] = useState<HandsOn | null>(null);
  const controlPanel = useControlPanel();

  const item = session?.items[session.index];
  const q = item ? questionById.get(item.questionId) : undefined;

  useEffect(() => {
    setSelected(null);
    setAnswered(null);
    setHandsOn(null);
    controlPanel.close();
  }, [session?.index, session?.id]);

  if (!session) {
    return (
      <div className="screen">
        <TopBar title="クイズ" />
        <Empty>進行中の問題はありません。</Empty>
      </div>
    );
  }
  if (!item || !q) {
    // 問題が消えた（データ更新など）ときは飛ばす
    if (item && !q) {
      setTimeout(() => setSession({ ...session, index: session.index + 1 }), 0);
      return null;
    }
    navigate('/result', true);
    return null;
  }

  const total = session.items.length;
  const optionById = new Map(q.options.map((o) => [o.id, o]));
  const ordered = item.order.map((id) => optionById.get(id)).filter((o): o is NonNullable<typeof o> => !!o);

  const confirm = async () => {
    if (!selected || answered) return;
    const correct = q.correctOptionIds.includes(selected);
    setAnswered({ optionId: selected, correct });
    setSession(recordResult(session, { questionId: q.id, optionId: selected, correct }, q));
    await recordAnswer(q.id, selected, correct, item.retry);
  };

  const markHandsOn = async (status: HandsOn) => {
    setHandsOn(status);
    await recordHandsOn(q.id, status);
    if (status === 'done' && !session.handsOnDone.includes(q.id)) setSession({ ...session, handsOnDone: [...session.handsOnDone, q.id] });
  };

  const next = () => {
    if (session.index + 1 >= session.items.length) {
      setSession({ ...session, index: session.index + 1 });
      navigate('/result');
    } else setSession({ ...session, index: session.index + 1 });
  };

  const quit = () => {
    if (session.results.length === 0 || confirmQuit()) {
      navigate(session.results.length ? '/result' : '/');
      if (!session.results.length) setSession(null);
    }
  };

  const correctLabels = q.correctOptionIds.map((id) => optionById.get(id)?.label).filter(Boolean);
  const guideIds = q.practice?.guideImageIds ?? [];
  const revert = q.practice?.restore ?? q.practice?.revert;
  const compareIds = q.practice?.compareImageIds ?? [];
  const wasDone = progress[q.id]?.handsOn === 'done';
  // 問題文に出てくる操作部の札。回答前は、選択肢に出てくる操作部を除く（答えを漏らさない）
  const chipKeys = answered ? controlsIn(q.shootingGoal, q.question) : safeQuestionControls(q);

  return (
    <div className="screen quiz">
      <TopBar
        title={`${Math.min(session.index + 1, total)} / ${total}`}
        back={null}
        right={
          <button className="text-btn" onClick={quit}>
            終了
          </button>
        }
      />
      <div className="progress-line" aria-hidden="true">
        <div style={{ width: `${((session.index + (answered ? 1 : 0)) / total) * 100}%` }} />
      </div>

      <Photo imageId={q.sceneImageId} className="quiz-photo" />

      <div className="pad">
        <p className="q-meta">
          {categoryLabel(q.category)}・{DIFFICULTY_LABEL[q.difficulty] ?? q.difficulty}
          {item.retry && <span className="tag">もう一度</span>}
          {q.verificationStatus !== 'verified' && <span className="tag tag-draft">{q.verificationStatus}</span>}
        </p>
        <p className="goal">
          <span className="goal-label">撮りたいもの</span>
          <ControlText text={q.shootingGoal} onPick={controlPanel.pick} allow={chipKeys} />
        </p>
        <h2 className="question">
          <ControlText text={q.question} onPick={controlPanel.pick} allow={chipKeys} />
        </h2>
        <ControlChips keys={chipKeys} open={controlPanel.open} onPick={controlPanel.pick} />
        <ControlPanel controlKey={controlPanel.open} onClose={controlPanel.close} />

        {!answered && <p className="handson-hint">GRを手元に用意して、どの操作で実現できるか考えながら実際に設定してみよう（カメラが無くても進められます）。</p>}

        <ul className="options" role="radiogroup" aria-label="選択肢">
          {ordered.map((o, i) => {
            const isSel = (answered?.optionId ?? selected) === o.id;
            const isCorrect = q.correctOptionIds.includes(o.id);
            const cls = ['option', isSel ? 'selected' : '', answered && isCorrect ? 'correct' : '', answered && isSel && !isCorrect ? 'wrong' : ''].join(' ');
            return (
              <li key={o.id}>
                <button className={cls} role="radio" aria-checked={isSel} disabled={!!answered} onClick={() => setSelected(o.id)}>
                  <span className="opt-key" aria-hidden="true">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="opt-body">
                    <span className="opt-label">{o.label}</span>
                    {answered && (
                      <span className="opt-feedback">
                        {isCorrect && (
                          <span className="opt-mark mark-ok">
                            <Icon name="check" size={16} /> 正解
                          </span>
                        )}
                        {isSel && !isCorrect && (
                          <span className="opt-mark mark-ng">
                            <Icon name="cross" size={16} /> あなたの回答
                          </span>
                        )}
                        {isSel && isCorrect && <span className="opt-mark">あなたの回答</span>}
                        {o.feedback}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {!answered ? (
          <div className="bottom-bar">
            <button className="primary-btn" disabled={!selected} onClick={confirm}>
              回答する
            </button>
          </div>
        ) : (
          <section className="answer" aria-live="polite">
            <Verdict correct={answered.correct} />
            {!answered.correct && <p className="answer-correct">正解は「{correctLabels.join('」「')}」</p>}
            <p className="explanation">{q.explanation}</p>
            {compareIds.length > 0 && (
              <div className={`compare compare-${Math.min(compareIds.length, 3)}`}>
                {compareIds.map((id) => (
                  <Photo key={id} imageId={id} className="compare-photo" />
                ))}
              </div>
            )}

            <h3 className="section-title">実機で試してみよう</h3>
            {q.practice?.instruction && <p>{q.practice.instruction}</p>}
            {guideIds.map((gid) => (
              <CameraDiagram key={gid} imageId={gid} highlight={q.practice.hotspots ?? []} />
            ))}
            {q.practice?.steps?.length > 0 && <StepList steps={q.practice.steps} />}
            {revert && (
              <div className="revert">
                <strong>元に戻す</strong>
                {Array.isArray(revert) ? <StepList steps={revert} /> : <p>{revert}</p>}
              </div>
            )}

            <div className="handson-choice" role="group" aria-label="実機操作の記録">
              <button className={`choice ${handsOn === 'done' ? 'on' : ''}`} aria-pressed={handsOn === 'done'} onClick={() => markHandsOn('done')}>
                <Icon name="hand" /> 操作できた
              </button>
              <button className={`choice ${handsOn === 'later' ? 'on' : ''}`} aria-pressed={handsOn === 'later'} onClick={() => markHandsOn('later')}>
                <Icon name="later" /> あとで試す
              </button>
            </div>
            {wasDone && handsOn === null && <p className="muted small">この問題は以前「操作できた」を記録済み</p>}

            <div className="bottom-bar">
              <button className="primary-btn" onClick={next}>
                {session.index + 1 >= session.items.length ? '結果を見る' : '次へ'}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function confirmQuit(): boolean {
  return window.confirm('ここで終了して結果を見ますか？（回答済みの分は記録されています）');
}

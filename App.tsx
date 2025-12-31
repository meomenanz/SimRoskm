
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, PlayerStats, AppData, ShopItem } from './types';
import { RANKS, SHOP_ITEMS, MOCK_APPS } from './constants';
import { generateAppToJudge } from './geminiService';

// --- Sound Engine ---
const useSounds = () => {
  const audioCtx = useRef<AudioContext | null>(null);

  const init = () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const playSound = (freq: number, type: OscillatorType, duration: number, volume = 0.1) => {
    init();
    if (!audioCtx.current) return;
    const osc = audioCtx.current.createOscillator();
    const gain = audioCtx.current.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.current.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.current.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.current.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.current.destination);
    osc.start();
    osc.stop(audioCtx.current.currentTime + duration);
  };

  const playClick = () => playSound(440, 'sine', 0.1, 0.05);
  const playBan = () => {
    playSound(150, 'square', 0.3, 0.1);
    playSound(100, 'sine', 0.4, 0.2);
  };
  const playSuccess = () => playSound(880, 'sine', 0.2, 0.1);
  const playError = () => {
    playSound(110, 'sawtooth', 0.5, 0.15);
    setTimeout(() => playSound(110, 'sawtooth', 0.5, 0.15), 200);
  };
  const playBribe = () => {
    playSound(1200, 'sine', 0.1, 0.05);
    setTimeout(() => playSound(1400, 'sine', 0.1, 0.05), 100);
    setTimeout(() => playSound(1600, 'sine', 0.1, 0.05), 200);
  };
  const playRankUp = () => {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => playSound(f, 'triangle', 0.3, 0.1), i * 150);
    });
  };

  return { playClick, playBan, playSuccess, playError, playBribe, playRankUp };
};

const LOADING_PHRASES = [
  "Ищем запрещенных котиков...", 
  "Анализируем мемы...", 
  "Проверяем на иностранное влияние...", 
  "Слушаем переговоры в Telegram...",
  "Прогреваем гербовую печать...",
  "Завариваем чай начальству..."
];

// --- Components ---

const Header: React.FC<{ stats: PlayerStats }> = ({ stats }) => {
  const currentRank = RANKS[stats.rankIndex];
  const progress = (stats.decisionsCount / (currentRank.decisionsRequired || 1)) * 100;

  const renderStrikes = () => {
    const slots = [];
    for (let i = 0; i < 3; i++) {
      let fillClass = "bg-transparent";
      let borderClass = "border-slate-700";
      let shadowClass = "";

      if (stats.strikes >= i + 1) {
        fillClass = "bg-red-600";
        borderClass = "border-red-500";
        shadowClass = "shadow-[0_0_8px_rgba(220,38,38,0.8)]";
      } else if (stats.strikes >= i + 0.5) {
        fillClass = "bg-gradient-to-r from-red-600 from-50% to-transparent to-50%";
        borderClass = "border-red-500/50";
      }

      slots.push(
        <div key={i} className={`w-4 h-4 rounded-full border-2 ${borderClass} ${fillClass} ${shadowClass} transition-all duration-300`} />
      );
    }
    return slots;
  };

  return (
    <div className="flex flex-col bg-slate-900 border-b border-slate-700 fixed top-0 w-full z-50 shadow-2xl">
      <div className="flex justify-between items-center p-4">
        <div className="flex flex-col">
          <span className="text-[10px] text-slate-500 font-black tracking-widest uppercase">Чин: <span className="text-red-500">{currentRank.name}</span></span>
          <div className="flex items-center space-x-2 mt-1">
            <div className="flex space-x-1">{renderStrikes()}</div>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Выговоры ({stats.strikes}/3)</span>
          </div>
          {stats.winStreak > 0 && (
            <div className="text-[8px] font-black text-green-500 uppercase mt-1">Серия: {stats.winStreak}/5 до амнистии</div>
          )}
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[10px] text-slate-500 font-black tracking-widest uppercase">Бюджет ведомства</span>
          <span className="text-xl font-mono font-bold text-yellow-400">{Math.floor(stats.money).toLocaleString()} ₽</span>
        </div>
      </div>
      <div className="h-1.5 w-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-700 ease-in-out" style={{ width: `${Math.min(100, progress)}%` }} />
      </div>
    </div>
  );
};

const DecisionScreen: React.FC<{
  app: AppData;
  onDecision: (action: 'ban' | 'keep' | 'bribe') => void;
  loading: boolean;
  showStamp: boolean;
}> = ({ app, onDecision, loading, showStamp }) => {
  if (loading) return (
    <div className="flex flex-col items-center justify-center space-y-8 p-12">
      <div className="relative">
        <div className="w-24 h-24 border-8 border-slate-800 border-t-red-600 rounded-full animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center text-2xl">🔎</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-black text-white uppercase tracking-widest animate-pulse">Анализ...</div>
      </div>
    </div>
  );

  return (
    <div className="max-w-md w-full bg-slate-900 rounded-[2.5rem] overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in duration-300 relative">
      {showStamp && (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none animate-in zoom-in fade-in duration-150 rotate-[-15deg]">
          <div className="border-[12px] border-red-600 px-8 py-4 text-7xl font-black text-red-600 uppercase tracking-tighter shadow-2xl bg-black/40 backdrop-blur-sm">ЗАБАНЕНО</div>
        </div>
      )}
      
      <div className="bg-gradient-to-br from-red-600 via-red-700 to-red-900 p-8 relative">
        <div className="absolute top-4 right-6 px-3 py-1 bg-black/30 rounded-full text-[10px] font-black text-red-200 uppercase tracking-widest">{app.category}</div>
        <h2 className="text-3xl font-black text-white uppercase tracking-tighter leading-none mt-2">{app.name}</h2>
      </div>
      
      <div className="p-8 space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <h3 className="text-green-500 font-black text-[10px] uppercase tracking-widest flex items-center"><span className="mr-1 text-lg">✚</span> Плюсы:</h3>
            <ul className="text-slate-400 space-y-1 leading-tight">
              {app.pros.map((p, i) => <li key={i} className="text-xs border-l-2 border-green-900/50 pl-2">{p}</li>)}
            </ul>
          </div>
          <div className="space-y-3">
            <h3 className="text-red-500 font-black text-[10px] uppercase tracking-widest flex items-center"><span className="mr-1 text-lg">✖</span> Угрозы:</h3>
            <ul className="text-slate-400 space-y-1 leading-tight">
              {app.cons.map((p, i) => <li key={i} className="text-xs border-l-2 border-red-900/50 pl-2">{p}</li>)}
            </ul>
          </div>
        </div>
        <div className="bg-slate-950/50 p-5 rounded-2xl border border-slate-800/50">
          <h4 className="text-[9px] font-black text-slate-600 uppercase mb-2">Формальный предлог:</h4>
          <p className="text-slate-300 text-sm leading-relaxed italic">"{app.reason}"</p>
        </div>
        
        <div className="flex flex-col space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => onDecision('ban')} className="bg-red-600 hover:bg-red-500 text-white font-black text-lg py-4 rounded-2xl transition-all active:scale-95 shadow-xl shadow-red-900/30">ЗАБАНИТЬ</button>
            <button onClick={() => onDecision('keep')} className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-4 rounded-2xl transition-all active:scale-95 border border-slate-700">НЕ ТРОГАТЬ</button>
          </div>
          {!app.isActuallySafe && app.bribe && (
            <button onClick={() => onDecision('bribe')} className="w-full bg-yellow-600 hover:bg-yellow-500 text-white font-black py-4 rounded-2xl transition-all active:scale-95 shadow-xl shadow-yellow-900/20 border border-yellow-500/50">💸 ПРИНЯТЬ ВЗЯТКУ (+{app.bribe} ₽, +0.5 выговора)</button>
          )}
        </div>
      </div>
    </div>
  );
};

const Tutorial: React.FC<{ step: number; onNext: () => void }> = ({ step, onNext }) => {
  const steps = [
    { title: "Привет, Стажер!", icon: "🎖️", text: "Твоя работа — следить за порядком. Мы делим всё на НАШЕ и ЧУЖОЕ. Продвигайся по службе и не дай себя уволить." },
    { title: "Банить или нет?", icon: "🛡️", text: "✅ НАШЕ (VK, Яндекс, Госуслуги) — нажимай 'НЕ ТРОГАТЬ'. \n🚩 ЧУЖОЕ (YouTube, Steam, TikTok) — нажимай 'ЗАБАНИТЬ'." },
    { title: "Соблазн и Серия", icon: "✨", text: "💸 Взятки дают деньги, но +0.5 ВЫГОВОРА. \n🔥 СЕРИЯ: Каждые 5 ПРАВИЛЬНЫХ ответов подряд сбрасывают ВСЕ твои выговоры!" },
    { title: "Выговор и Чин", icon: "📈", text: "За ошибку — +1 ВЫГОВОР. Накопишь 3 — уволен. Служи верно, и станешь Легендой Цензуры!" }
  ];
  const current = steps[step];
  return (
    <div className="fixed inset-0 z-[200] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in">
      <div className="max-w-sm w-full bg-slate-900 border-2 border-red-600 rounded-[2.5rem] p-10 text-center space-y-8 shadow-2xl">
        <div className="text-7xl animate-bounce">{current.icon}</div>
        <div className="space-y-4">
          <h2 className="text-3xl font-black text-white uppercase tracking-tighter leading-tight">{current.title}</h2>
          <p className="text-slate-400 text-sm leading-relaxed whitespace-pre-wrap font-medium">{current.text}</p>
        </div>
        <button onClick={onNext} className="w-full bg-red-600 hover:bg-red-500 py-5 rounded-2xl font-black text-white uppercase tracking-widest transition-all active:scale-95">ДАЛЕЕ</button>
      </div>
    </div>
  );
};

const Shop: React.FC<{ 
  stats: PlayerStats; 
  onBuy: (item: ShopItem) => void; 
  onClose: () => void 
}> = ({ stats, onBuy, onClose }) => {
  const categories = Array.from(new Set(SHOP_ITEMS.map(i => i.category)));
  const [activeTab, setActiveTab] = useState(categories[0]);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 flex flex-col pt-24 animate-in slide-in-from-bottom duration-300">
      <div className="flex justify-between items-center px-6 pb-6 border-b border-slate-900">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tighter leading-none">МАГАЗИН</h2>
          <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mt-1">Средства контроля</p>
        </div>
        <button onClick={onClose} className="w-12 h-12 flex items-center justify-center bg-slate-900 hover:bg-slate-800 rounded-full text-white">✖</button>
      </div>
      <div className="flex overflow-x-auto px-6 py-4 space-x-2 no-scrollbar">
        {categories.map(cat => (
          <button key={cat} onClick={() => setActiveTab(cat)} className={`px-5 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest whitespace-nowrap transition-all ${activeTab === cat ? 'bg-red-600 text-white shadow-lg' : 'bg-slate-900 text-slate-500'}`}>{cat}</button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        {SHOP_ITEMS.filter(i => i.category === activeTab).map(item => {
          const isOwned = stats.ownedItems.includes(item.id);
          const canAfford = stats.money >= item.price;
          return (
            <div key={item.id} className={`p-5 rounded-3xl border transition-all ${isOwned ? 'bg-slate-900/30 border-green-900/20 opacity-60' : 'bg-slate-900 border-slate-800' } flex justify-between items-center`}>
              <div className="flex-1 pr-4">
                <h4 className={`font-black text-sm uppercase tracking-tight ${isOwned ? 'text-green-500' : 'text-white'}`}>{item.name}</h4>
                <p className="text-xs text-slate-500 font-medium leading-snug mt-1">{item.description}</p>
                <div className="mt-2 text-[10px] font-black text-red-500 uppercase tracking-widest">+{Math.round(item.bonus * 100)}% Доход</div>
              </div>
              <button onClick={() => !isOwned && onBuy(item)} disabled={isOwned || !canAfford} className={`w-24 py-3 rounded-2xl font-black text-xs ${isOwned ? 'bg-green-600/10 text-green-500 cursor-default' : canAfford ? 'bg-white text-black hover:bg-red-600 hover:text-white' : 'bg-slate-800 text-slate-600 cursor-not-allowed'}`}>
                {isOwned ? 'КУПЛЕНО' : `${item.price.toLocaleString()} ₽`}
              </button>
            </div>
          );
        })}
        <div className="h-24" />
      </div>
    </div>
  );
};

const MoneyAnimation: React.FC<{ value: number }> = ({ value }) => (
  <div className="fixed inset-0 pointer-events-none z-[100] flex items-center justify-center">
    <div className="animate-in slide-out-to-top-32 fade-out duration-1000 text-4xl font-black text-yellow-400">+{Math.floor(value)} ₽</div>
  </div>
);

// --- Main App ---

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [stats, setStats] = useState<PlayerStats>({
    money: 0, rankIndex: 0, decisionsCount: 0, totalDecisions: 0, ownedItems: [], strikes: 0, tutorialStep: 0, winStreak: 0
  });
  const [currentApp, setCurrentApp] = useState<AppData | null>(null);
  const [loading, setLoading] = useState(false);
  const [showStamp, setShowStamp] = useState(false);
  const [showMoney, setShowMoney] = useState<number | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  
  const sounds = useSounds();

  useEffect(() => {
    const saved = localStorage.getItem('rkn_sim_v7');
    if (saved) setStats(JSON.parse(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem('rkn_sim_v7', JSON.stringify(stats));
  }, [stats]);

  const loadApp = useCallback(async () => {
    setLoading(true);
    setGameState(GameState.SEARCHING);
    setTimeout(async () => {
      let app: AppData;
      if (Math.random() > 0.6 && process.env.API_KEY) {
        app = await generateAppToJudge();
      } else {
        app = MOCK_APPS[Math.floor(Math.random() * MOCK_APPS.length)];
      }
      setCurrentApp(app);
      setLoading(false);
      setGameState(GameState.DECISION);
    }, 1000);
  }, []);

  const handleStart = () => {
    sounds.playClick();
    if (stats.totalDecisions === 0 && stats.tutorialStep === 0) setGameState(GameState.TUTORIAL);
    else loadApp();
  };

  // Fixed: nextTutorial function to handle stepping through tutorial or starting game
  const nextTutorial = () => {
    if (stats.tutorialStep < 3) {
      setStats(prev => ({ ...prev, tutorialStep: prev.tutorialStep + 1 }));
    } else {
      loadApp();
    }
  };

  const handleDecision = (action: 'ban' | 'keep' | 'bribe') => {
    if (!currentApp) return;

    let isCorrect = false;
    let strikeIncrement = 0;
    let reward = 0;
    
    const rank = RANKS[stats.rankIndex];
    const shopBonus = stats.ownedItems.reduce((acc, id) => acc + (SHOP_ITEMS.find(i => i.id === id)?.bonus || 0), 1);
    const standardReward = 100 * rank.multiplier * shopBonus;

    if (action === 'ban') {
      sounds.playBan();
      setShowStamp(true);
      setTimeout(() => setShowStamp(false), 800);
      isCorrect = !currentApp.isActuallySafe;
    } else if (action === 'keep') {
      sounds.playClick();
      isCorrect = currentApp.isActuallySafe;
    } else if (action === 'bribe') {
      sounds.playBribe();
      reward = currentApp.bribe || 0;
      strikeIncrement = 0.5;
    }

    if (action !== 'bribe') {
      if (isCorrect) {
        reward = standardReward;
        sounds.playSuccess();
      } else {
        strikeIncrement = 1;
        sounds.playError();
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 500);
      }
    }

    const nextStrikes = stats.strikes + strikeIncrement;
    const nextWinStreak = isCorrect ? stats.winStreak + 1 : 0;
    const finalStrikes = nextWinStreak >= 5 ? 0 : nextStrikes;

    if (finalStrikes >= 3) {
      setGameState(GameState.GAME_OVER);
      return;
    }

    if (reward > 0) {
      setShowMoney(reward);
      setTimeout(() => setShowMoney(null), 1000);
    }

    setStats(prev => {
      const nextCount = isCorrect ? prev.decisionsCount + 1 : prev.decisionsCount;
      const isRankUp = nextCount >= rank.decisionsRequired;
      const nextRankIndex = isRankUp ? Math.min(prev.rankIndex + 1, RANKS.length - 1) : prev.rankIndex;
      
      if (isRankUp) sounds.playRankUp();

      return {
        ...prev,
        money: prev.money + reward,
        decisionsCount: isRankUp ? 0 : nextCount,
        totalDecisions: prev.totalDecisions + 1,
        strikes: finalStrikes,
        rankIndex: nextRankIndex,
        winStreak: nextWinStreak >= 5 ? 0 : nextWinStreak
      };
    });

    setTimeout(() => {
      if (isCorrect && stats.decisionsCount + 1 >= rank.decisionsRequired && stats.rankIndex < RANKS.length - 1) {
        setGameState(GameState.RANK_UP);
      } else {
        loadApp();
      }
    }, action === 'ban' ? 800 : 200);
  };

  const handleBuy = (item: ShopItem) => {
    sounds.playClick();
    if (stats.money >= item.price && !stats.ownedItems.includes(item.id)) {
      setStats(prev => ({
        ...prev,
        money: prev.money - item.price,
        ownedItems: [...prev.ownedItems, item.id]
      }));
    }
  };

  const restartGame = () => {
    sounds.playClick();
    setStats({ money: 0, rankIndex: 0, decisionsCount: 0, totalDecisions: 0, ownedItems: [], strikes: 0, tutorialStep: 0, winStreak: 0 });
    setGameState(GameState.MENU);
  };

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-red-600/40 overflow-hidden ${isShaking ? 'animate-[shake_0.5s_ease-in-out]' : ''}`}>
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translate(0, 0); }
          10%, 30%, 50%, 70%, 90% { transform: translate(-10px, 0); }
          20%, 40%, 60%, 80% { transform: translate(10px, 0); }
        }
      `}</style>

      {gameState !== GameState.MENU && gameState !== GameState.GAME_OVER && gameState !== GameState.TUTORIAL && <Header stats={stats} />}

      <main className="pt-28 pb-32 px-6 flex items-center justify-center min-h-screen">
        {gameState === GameState.MENU && (
          <div className="text-center space-y-12 animate-in fade-in slide-in-from-top duration-700">
            <h1 className="text-7xl md:text-8xl font-black italic tracking-tighter uppercase leading-[0.8]"><span className="gradient-text">СИМУЛЯТОР</span><br />РКН</h1>
            <button onClick={handleStart} className="px-16 py-8 bg-red-600 rounded-[2.5rem] text-4xl font-black uppercase tracking-widest shadow-2xl hover:scale-105 active:scale-95 transition-all">ИГРАТЬ</button>
            <div className="text-[10px] text-slate-600 font-black tracking-[0.5em] uppercase">СЛОЖНОСТЬ: ПАТРИОТИЧЕСКАЯ 2.0</div>
          </div>
        )}

        {(gameState === GameState.DECISION || gameState === GameState.SEARCHING) && currentApp && (
          <DecisionScreen app={currentApp} onDecision={handleDecision} loading={gameState === GameState.SEARCHING} showStamp={showStamp} />
        )}

        {gameState === GameState.RANK_UP && (
          <div className="text-center space-y-8 animate-in zoom-in duration-500">
            <h2 className="text-6xl font-black text-red-500 uppercase italic leading-none">НОВЫЙ ЧИН!</h2>
            <p className="text-slate-400 font-bold uppercase tracking-widest">{RANKS[stats.rankIndex].name}</p>
            <button onClick={loadApp} className="px-12 py-5 bg-white text-black font-black rounded-2xl uppercase tracking-widest shadow-2xl hover:bg-red-600 hover:text-white transition-colors">СЛУЖУ ОТЕЧЕСТВУ!</button>
          </div>
        )}

        {gameState === GameState.TUTORIAL && <Tutorial step={stats.tutorialStep} onNext={() => { sounds.playClick(); nextTutorial(); }} />}
        {gameState === GameState.GAME_OVER && (
          <div className="fixed inset-0 z-[300] bg-slate-950 flex flex-col items-center justify-center p-10 text-center animate-in fade-in">
            <h1 className="text-6xl font-black text-white uppercase tracking-tighter mb-4 italic leading-none">ТЫ УВОЛЕН!</h1>
            <p className="text-slate-400 text-sm mb-12 max-w-sm">Выговоры превысили лимит. Твоя карьера окончена. Иди работать в McDonald's... а, точно, он тоже закрыт.</p>
            <button onClick={restartGame} className="px-12 py-6 bg-white text-red-900 font-black text-xl rounded-[2rem] hover:scale-110 shadow-2xl transition-all">ЗАНОВО</button>
          </div>
        )}
        {gameState === GameState.SHOP && <Shop stats={stats} onBuy={handleBuy} onClose={() => { sounds.playClick(); setGameState(GameState.DECISION); }} />}
      </main>

      {showMoney !== null && <MoneyAnimation value={showMoney} />}

      {(gameState === GameState.DECISION || gameState === GameState.SEARCHING) && (
        <div className="fixed bottom-8 inset-x-0 flex justify-center z-40 px-6 animate-in slide-in-from-bottom duration-500">
           <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 p-2 rounded-3xl flex space-x-2 shadow-2xl">
             <button onClick={() => { sounds.playClick(); setGameState(GameState.SHOP); }} className="bg-slate-800 hover:bg-slate-700 text-slate-400 px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest">🛒 МАГАЗИН</button>
             <button onClick={() => { sounds.playClick(); loadApp(); }} className="bg-white text-black hover:bg-red-600 hover:text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest">⚡ ДАЛЬШЕ</button>
           </div>
        </div>
      )}
    </div>
  );
}

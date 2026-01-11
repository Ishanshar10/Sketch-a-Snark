import React, { useState, useCallback } from 'react';
import { GameState, GameMode, JudgePersona, RoundResult } from './types';
import { PERSONAS } from './constants';
import { CanvasBoard } from './components/CanvasBoard';
import { generateChallenge, judgeDrawing, remasterDrawing } from './services/geminiService';
import { ArrowRight, Loader2, RefreshCw, Wand2, Sparkles, Swords, User, Trophy, Crown } from 'lucide-react';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [gameMode, setGameMode] = useState<GameMode>(GameMode.SINGLE);
  const [currentPersona, setCurrentPersona] = useState<JudgePersona>(PERSONAS[0]);
  const [challenge, setChallenge] = useState<string>("");
  
  // Multiplayer State
  const [currentTurn, setCurrentTurn] = useState<1 | 2>(1);
  const [player1Data, setPlayer1Data] = useState<string | null>(null);
  const [player2Data, setPlayer2Data] = useState<string | null>(null);
  const [player1Result, setPlayer1Result] = useState<RoundResult | null>(null);
  const [player2Result, setPlayer2Result] = useState<RoundResult | null>(null);
  
  // Single Player specific
  const [remasteredImage, setRemasteredImage] = useState<string | null>(null);
  const [isRemastering, setIsRemastering] = useState(false);
  const [streak, setStreak] = useState(0);

  // Temporary holding for current canvas export
  const [currentDrawingData, setCurrentDrawingData] = useState<string | null>(null);

  const startGame = async (mode: GameMode) => {
    setGameMode(mode);
    setGameState(GameState.PLAYING);
    setCurrentTurn(1);
    setPlayer1Data(null);
    setPlayer2Data(null);
    setPlayer1Result(null);
    setPlayer2Result(null);
    setCurrentDrawingData(null);
    setRemasteredImage(null);
    setIsRemastering(false);

    // Pick random persona
    const randomPersona = PERSONAS[Math.floor(Math.random() * PERSONAS.length)];
    setCurrentPersona(randomPersona);
    
    // Generate challenge
    const newChallenge = await generateChallenge();
    setChallenge(newChallenge);
  };

  const handleSubmit = async () => {
    if (!currentDrawingData) return;

    if (gameMode === GameMode.SINGLE) {
      setPlayer1Data(currentDrawingData);
      setGameState(GameState.JUDGING);
      const roundResult = await judgeDrawing(currentDrawingData, challenge, currentPersona);
      setPlayer1Result(roundResult);
      if (roundResult.score > 70) setStreak(s => s + 1);
      else setStreak(0);
      setGameState(GameState.RESULT);
    } else {
      // VERSUS MODE
      if (currentTurn === 1) {
        setPlayer1Data(currentDrawingData);
        setCurrentDrawingData(null); // Reset for next player
        setGameState(GameState.INTERMISSION);
      } else {
        setPlayer2Data(currentDrawingData);
        setGameState(GameState.JUDGING);
        
        // Judge both in parallel
        if (player1Data) {
            const [p1Result, p2Result] = await Promise.all([
                judgeDrawing(player1Data, challenge, currentPersona),
                judgeDrawing(currentDrawingData, challenge, currentPersona)
            ]);
            setPlayer1Result(p1Result);
            setPlayer2Result(p2Result);
            setGameState(GameState.RESULT);
        }
      }
    }
  };

  const startNextTurn = () => {
    setCurrentTurn(2);
    setGameState(GameState.PLAYING);
  };

  const handleRemaster = async () => {
    if (isRemastering || remasteredImage) return;
    setIsRemastering(true);
    const url = await remasterDrawing(challenge);
    setRemasteredImage(url);
    setIsRemastering(false);
  };

  const handleCanvasExport = useCallback((base64: string) => {
    setCurrentDrawingData(base64);
  }, []);

  const getWinner = () => {
    if (!player1Result || !player2Result) return 0;
    if (player1Result.score > player2Result.score) return 1;
    if (player2Result.score > player1Result.score) return 2;
    return 0; // Tie
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col font-sans text-stone-900 selection:bg-stone-300">
      
      {/* Header */}
      <header className="px-6 py-4 flex justify-between items-center bg-white/50 backdrop-blur-sm sticky top-0 z-10 border-b border-stone-200">
        <div className="flex items-center gap-2">
           <span className="text-2xl">🎨</span>
           <h1 className="text-xl font-bold tracking-tight hidden sm:block">Sketch & Snark</h1>
        </div>
        
        <div className="flex items-center gap-4 text-sm font-medium">
            {gameState === GameState.PLAYING && gameMode === GameMode.VERSUS && (
                 <div className={`px-3 py-1 rounded-full flex items-center gap-2 ${currentTurn === 1 ? 'bg-blue-100 text-blue-900' : 'bg-orange-100 text-orange-900'}`}>
                    <User size={16} /> Player {currentTurn} Drawing
                 </div>
            )}
            {gameState !== GameState.MENU && gameMode === GameMode.SINGLE && (
                <div className="bg-stone-200 px-3 py-1 rounded-full">Streak: {streak} 🔥</div>
            )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 flex flex-col items-center justify-center">
        
        {/* MENU STATE */}
        {gameState === GameState.MENU && (
          <div className="text-center max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="mb-8 relative">
              <div className="absolute inset-0 bg-gradient-to-r from-pink-500 to-violet-500 blur-3xl opacity-20 rounded-full"></div>
              <h1 className="relative text-6xl font-black mb-4 tracking-tighter text-stone-900">
                Sketch<br/>& Snark
              </h1>
              <p className="text-xl text-stone-600 leading-relaxed mb-8">
                Can your doodles impress the most chaotic AI art critics on the internet?
              </p>
            </div>
            
            <div className="flex flex-col gap-4 w-full max-w-xs mx-auto">
                <button 
                onClick={() => startGame(GameMode.SINGLE)}
                className="group relative flex items-center justify-center px-8 py-4 font-bold text-white transition-all duration-200 bg-stone-900 rounded-xl hover:bg-stone-800 hover:scale-105 hover:shadow-xl ring-offset-2 focus:ring-2 ring-stone-900"
                >
                <User className="mr-2 w-5 h-5" />
                Single Player
                </button>
                
                <button 
                onClick={() => startGame(GameMode.VERSUS)}
                className="group relative flex items-center justify-center px-8 py-4 font-bold text-stone-900 transition-all duration-200 bg-white border-2 border-stone-200 rounded-xl hover:border-stone-900 hover:scale-105 hover:shadow-xl"
                >
                <Swords className="mr-2 w-5 h-5" />
                Versus Mode (Local)
                </button>
            </div>

            <div className="mt-8 flex justify-center gap-2 flex-wrap opacity-60">
                {PERSONAS.map(p => (
                   <span key={p.id} title={p.name} className="text-2xl cursor-help hover:scale-125 transition-transform">{p.icon}</span>
                ))}
            </div>
          </div>
        )}

        {/* LOADING */}
        {gameState === GameState.PLAYING && !challenge && (
           <div className="flex flex-col items-center gap-4 animate-in fade-in zoom-in duration-300">
             <Loader2 className="w-12 h-12 animate-spin text-stone-400" />
             <p className="text-stone-500 font-medium animate-pulse">Consulting the Muses...</p>
           </div>
        )}

        {/* PLAYING STATE */}
        {gameState === GameState.PLAYING && challenge && (
          <div className="w-full flex flex-col items-center gap-6 animate-in fade-in duration-500">
            {/* Persona Badge */}
            <div className={`flex items-center gap-3 px-6 py-3 rounded-full shadow-sm border-2 border-white ${currentPersona.color}`}>
              <span className="text-2xl">{currentPersona.icon}</span>
              <div>
                <p className="text-xs opacity-75 uppercase tracking-wider font-bold">Judge</p>
                <p className="font-bold leading-none">{currentPersona.name}</p>
              </div>
            </div>

            {/* Challenge */}
            <div className="text-center">
              <p className="text-stone-500 text-sm font-medium uppercase tracking-widest mb-2">
                 {gameMode === GameMode.VERSUS ? `Player ${currentTurn}: Draw This` : "Draw This"}
              </p>
              <h2 className="text-3xl md:text-4xl font-black text-stone-900 leading-tight max-w-2xl">
                {challenge}
              </h2>
            </div>

            {/* Canvas - Force remount on turn change to clear */}
            <CanvasBoard 
                key={`${gameMode}-${currentTurn}`} 
                onExport={handleCanvasExport} 
                isLocked={false} 
            />

            {/* Action Bar */}
            <div className="w-full max-w-2xl flex justify-between items-center mt-4">
              <button 
                 onClick={() => setGameState(GameState.MENU)}
                 className="text-stone-400 hover:text-stone-600 text-sm font-medium px-4 py-2 hover:bg-stone-100 rounded-lg transition-colors"
              >
                Quit
              </button>
              <button 
                onClick={handleSubmit}
                disabled={!currentDrawingData}
                className="flex items-center gap-2 bg-stone-900 text-white px-8 py-3 rounded-full font-bold shadow-lg hover:shadow-xl hover:bg-stone-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-1"
              >
                {gameMode === GameMode.VERSUS && currentTurn === 1 ? 'Next Player' : 'Submit to Critic'}
                <ArrowRight size={20} />
              </button>
            </div>
          </div>
        )}

        {/* INTERMISSION (PASS DEVICE) */}
        {gameState === GameState.INTERMISSION && (
             <div className="text-center animate-in zoom-in duration-300 max-w-md bg-white p-12 rounded-3xl shadow-2xl border border-stone-100">
                 <div className="w-20 h-20 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-6">
                    <User size={40} />
                 </div>
                 <h2 className="text-3xl font-black mb-4">Player 2's Turn</h2>
                 <p className="text-stone-500 mb-8 text-lg">
                    Pass the device to Player 2. <br/>
                    Don't let them see your masterpiece!
                 </p>
                 <button 
                    onClick={startNextTurn}
                    className="w-full bg-stone-900 text-white px-8 py-4 rounded-xl font-bold shadow-lg hover:bg-stone-800 transition-all"
                 >
                    I am Player 2
                 </button>
             </div>
        )}

        {/* JUDGING STATE */}
        {gameState === GameState.JUDGING && (
          <div className="text-center animate-in fade-in zoom-in duration-500">
             <div className="mb-6 relative inline-block">
                <div className="absolute inset-0 bg-stone-200 rounded-full animate-ping opacity-75"></div>
                <div className="relative bg-white p-6 rounded-full shadow-xl border-4 border-stone-100">
                   <span className="text-6xl animate-bounce block">{currentPersona.icon}</span>
                </div>
             </div>
             <h3 className="text-2xl font-bold mb-2">Judging...</h3>
             <p className="text-stone-500 max-w-sm mx-auto">
               {currentPersona.name} is comparing your skills.
             </p>
          </div>
        )}

        {/* RESULT STATE */}
        {gameState === GameState.RESULT && (
            <div className="w-full animate-in slide-in-from-bottom-8 duration-700 pb-12">
                
                {/* VERSUS RESULTS */}
                {gameMode === GameMode.VERSUS && player1Result && player2Result && (
                    <div className="flex flex-col gap-8">
                        {/* Winner Banner */}
                        <div className="text-center mb-4">
                             <div className="inline-flex items-center gap-3 bg-yellow-100 text-yellow-800 px-6 py-2 rounded-full font-bold border border-yellow-200 shadow-sm">
                                <Trophy size={20} />
                                {getWinner() === 0 ? "It's a Tie!" : `Player ${getWinner()} Wins!`}
                             </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6 items-stretch">
                             {/* Player 1 Card */}
                             <div className={`relative bg-white rounded-3xl overflow-hidden shadow-xl border-2 ${getWinner() === 1 ? 'border-yellow-400 ring-4 ring-yellow-100' : 'border-stone-100'}`}>
                                {getWinner() === 1 && <div className="absolute top-4 right-4 bg-yellow-400 text-white p-2 rounded-full shadow-lg z-10"><Crown size={24} fill="currentColor" /></div>}
                                <div className="p-4 bg-stone-50 border-b border-stone-100 text-center font-bold text-stone-500 uppercase tracking-widest text-sm">Player 1</div>
                                <div className="p-6 flex flex-col items-center gap-4">
                                     <div className="w-full aspect-[4/3] bg-white rounded-xl border border-stone-100 flex items-center justify-center p-2">
                                        {player1Data && <img src={player1Data} className="max-w-full max-h-full object-contain" />}
                                     </div>
                                     <div className="text-center">
                                         <div className="text-4xl font-black text-stone-900 mb-2">{player1Result.score}</div>
                                         <p className="italic text-stone-600">"{player1Result.critique}"</p>
                                     </div>
                                </div>
                             </div>

                             {/* Player 2 Card */}
                             <div className={`relative bg-white rounded-3xl overflow-hidden shadow-xl border-2 ${getWinner() === 2 ? 'border-yellow-400 ring-4 ring-yellow-100' : 'border-stone-100'}`}>
                                {getWinner() === 2 && <div className="absolute top-4 right-4 bg-yellow-400 text-white p-2 rounded-full shadow-lg z-10"><Crown size={24} fill="currentColor" /></div>}
                                <div className="p-4 bg-stone-50 border-b border-stone-100 text-center font-bold text-stone-500 uppercase tracking-widest text-sm">Player 2</div>
                                <div className="p-6 flex flex-col items-center gap-4">
                                     <div className="w-full aspect-[4/3] bg-white rounded-xl border border-stone-100 flex items-center justify-center p-2">
                                        {player2Data && <img src={player2Data} className="max-w-full max-h-full object-contain" />}
                                     </div>
                                     <div className="text-center">
                                         <div className="text-4xl font-black text-stone-900 mb-2">{player2Result.score}</div>
                                         <p className="italic text-stone-600">"{player2Result.critique}"</p>
                                     </div>
                                </div>
                             </div>
                        </div>
                    </div>
                )}

                {/* SINGLE PLAYER RESULTS */}
                {gameMode === GameMode.SINGLE && player1Result && (
                    <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-xl overflow-hidden border border-stone-100">
                        <div className={`p-8 ${currentPersona.color} flex flex-col md:flex-row gap-6 items-center md:items-start`}>
                        <div className="bg-white/90 backdrop-blur rounded-2xl p-6 text-center min-w-[140px] shadow-sm">
                            <div className="text-5xl font-black mb-1 text-stone-900">{player1Result.score}</div>
                            <div className="text-xs font-bold uppercase tracking-wider text-stone-500">Score</div>
                        </div>
                        <div className="flex-1 text-center md:text-left">
                            <div className="flex items-center gap-2 justify-center md:justify-start mb-2 opacity-75">
                                <span className="text-xl">{currentPersona.icon}</span>
                                <span className="font-bold">{currentPersona.name} says:</span>
                            </div>
                            <p className="text-xl md:text-2xl font-medium italic leading-relaxed">
                                "{player1Result.critique}"
                            </p>
                        </div>
                        </div>

                        <div className="p-8 grid md:grid-cols-2 gap-8">
                            <div className="flex flex-col gap-3">
                                <h4 className="font-bold text-stone-400 text-sm uppercase tracking-wider">Your "Art"</h4>
                                <div className="aspect-[4/3] bg-stone-50 rounded-xl overflow-hidden border-2 border-stone-100 shadow-inner p-4 flex items-center justify-center">
                                    {player1Data && <img src={player1Data} alt="User drawing" className="max-w-full max-h-full object-contain shadow-sm transform -rotate-1" />}
                                </div>
                            </div>

                            <div className="flex flex-col gap-3">
                                <h4 className="font-bold text-purple-400 text-sm uppercase tracking-wider flex items-center gap-2">
                                    <Sparkles size={14} />
                                    The Vision
                                </h4>
                                <div className="aspect-[4/3] bg-stone-900 rounded-xl overflow-hidden border-2 border-stone-800 shadow-inner relative group">
                                    {remasteredImage ? (
                                    <img src={remasteredImage} alt="Remastered" className="w-full h-full object-cover animate-in fade-in duration-1000" />
                                    ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-stone-500 gap-3 p-6 text-center">
                                        {isRemastering ? (
                                        <>
                                            <Loader2 className="animate-spin text-purple-500" size={32} />
                                            <span className="text-sm">Imagining greatness...</span>
                                        </>
                                        ) : (
                                        <>
                                            <Wand2 className="opacity-50" size={32} />
                                            <p className="text-sm">See how it should have looked.</p>
                                            <button 
                                            onClick={handleRemaster}
                                            className="mt-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition-colors border border-white/10"
                                            >
                                            Generate Masterpiece
                                            </button>
                                        </>
                                        )}
                                    </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex justify-center mt-12">
                    <button 
                        onClick={() => startGame(gameMode)}
                        className="bg-stone-900 text-white px-12 py-4 rounded-full font-bold shadow-xl hover:scale-105 hover:bg-stone-800 transition-all flex items-center gap-3"
                    >
                        <RefreshCw className="w-5 h-5" />
                        Next Round
                    </button>
                </div>
            </div>
        )}

      </main>
    </div>
  );
};

export default App;

'use client';
import { useState, useEffect } from 'react';
import Card from '@/components/Card';
import Loading from '@/components/Loading';
import { Meeting, SpeakerSegment } from '@/types';

interface PracticeScenario {
  id: string;
  type: 'audience_tailoring' | 'closing_specificity';
  title: string;
  context: string;
  prompt: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

interface ScoreResult {
  score: number;
  feedback: string;
  suggestions: string[];
  improved_version: string;
}

type PracticeMode = 'select' | 'replay' | 'scenario' | 'drill';
type DrillType = 'sixty_second' | 'close_it' | 'flip_it' | 'filler_purge';

export default function Practice() {
  const [mode, setMode] = useState<PracticeMode>('select');
  const [loading, setLoading] = useState(false);
  
  // Replay mode state
  const [replayMeetings, setReplayMeetings] = useState<Meeting[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [speakerSegments, setSpeakerSegments] = useState<SpeakerSegment[]>([]);
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0);
  const [userResponse, setUserResponse] = useState('');
  const [replayResults, setReplayResults] = useState<ScoreResult[]>([]);
  
  // Scenario mode state
  const [scenarios, setScenarios] = useState<PracticeScenario[]>([]);
  const [selectedScenario, setSelectedScenario] = useState<PracticeScenario | null>(null);
  const [scenarioResponse, setScenarioResponse] = useState('');
  const [scenarioResult, setScenarioResult] = useState<ScoreResult | null>(null);
  
  // Drill mode state
  const [drillType, setDrillType] = useState<DrillType | null>(null);
  const [drillTimer, setDrillTimer] = useState(60);
  const [drillActive, setDrillActive] = useState(false);
  const [drillResponse, setDrillResponse] = useState('');
  const [drillResult, setDrillResult] = useState<ScoreResult | null>(null);
  const [drillPrompt, setDrillPrompt] = useState('');
  
  // Streak tracking
  const [currentStreak, setCurrentStreak] = useState(0);

  // Timer effect for drills
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (drillActive && drillTimer > 0) {
      interval = setInterval(() => {
        setDrillTimer(prev => prev - 1);
      }, 1000);
    } else if (drillTimer === 0 && drillActive) {
      setDrillActive(false);
      handleDrillSubmit();
    }
    return () => clearInterval(interval);
  }, [drillActive, drillTimer]);

  // Load data based on mode
  useEffect(() => {
    if (mode === 'replay') {
      loadReplayMeetings();
    } else if (mode === 'scenario') {
      loadScenarios();
    }
  }, [mode]);

  const loadReplayMeetings = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/practice/meetings');
      const data = await response.json();
      setReplayMeetings(data.meetings);
    } catch (error) {
      console.error('Error loading replay meetings:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadScenarios = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/practice/scenarios');
      const data = await response.json();
      setScenarios(data.scenarios);
    } catch (error) {
      console.error('Error loading scenarios:', error);
    } finally {
      setLoading(false);
    }
  };

  const startReplayPractice = async (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setLoading(true);
    try {
      const response = await fetch(`/api/meetings/${meeting.id}/segments`);
      if (response.ok) {
        const segments = await response.json();
        // Filter to only Rusty's segments for practice
        const rustySegments = segments.filter((s: SpeakerSegment) => 
          s.speaker.toLowerCase().includes('rusty') || s.speaker.toLowerCase().includes('russell')
        );
        setSpeakerSegments(rustySegments);
        setCurrentSegmentIndex(0);
      }
    } catch (error) {
      console.error('Error loading speaker segments:', error);
    } finally {
      setLoading(false);
    }
  };

  const submitReplayResponse = async () => {
    if (!selectedMeeting || !userResponse.trim()) return;
    
    setLoading(true);
    try {
      const context = `Meeting: ${selectedMeeting.meeting_type} with ${selectedMeeting.participants} on ${selectedMeeting.date}`;
      const response = await fetch('/api/practice/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          response: userResponse,
          context: context,
          dimension: 'audience_tailoring', // Default for replay mode
          scenario_type: 'replay'
        })
      });
      
      const result = await response.json();
      setReplayResults(prev => [...prev, result]);
      
      // Move to next segment or finish
      if (currentSegmentIndex < speakerSegments.length - 1) {
        setCurrentSegmentIndex(prev => prev + 1);
        setUserResponse('');
      }
    } catch (error) {
      console.error('Error submitting replay response:', error);
    } finally {
      setLoading(false);
    }
  };

  const submitScenarioResponse = async () => {
    if (!selectedScenario || !scenarioResponse.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/practice/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          response: scenarioResponse,
          context: selectedScenario.context,
          dimension: selectedScenario.type,
          scenario_type: 'scenario'
        })
      });
      
      const result = await response.json();
      setScenarioResult(result);
      
      // Update streak
      if (result.score >= 7) {
        setCurrentStreak(prev => prev + 1);
      } else {
        setCurrentStreak(0);
      }
    } catch (error) {
      console.error('Error submitting scenario response:', error);
    } finally {
      setLoading(false);
    }
  };

  const startDrill = (type: DrillType) => {
    setDrillType(type);
    setDrillResponse('');
    setDrillResult(null);
    
    const prompts = {
      sixty_second: "Explain the current status of the WAVE platform and next steps in 60 seconds.",
      close_it: "You've just finished discussing innovation pod priorities. Close the meeting with specific next steps.",
      flip_it: "Rewrite this statement to be audience-focused: 'I think we should implement the new architecture because it's more elegant.'",
      filler_purge: "Respond to this question without using filler words (um, uh, like, you know): 'What's your take on the hackathon proposal?'"
    };
    
    setDrillPrompt(prompts[type]);
    
    if (type === 'sixty_second') {
      setDrillTimer(60);
      setDrillActive(true);
    }
  };

  const handleDrillSubmit = async () => {
    if (!drillType || !drillResponse.trim()) return;
    
    setLoading(true);
    try {
      const dimension = drillType === 'close_it' ? 'closing_specificity' : 'audience_tailoring';
      const response = await fetch('/api/practice/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          response: drillResponse,
          context: drillPrompt,
          dimension: dimension,
          scenario_type: 'drill'
        })
      });
      
      const result = await response.json();
      setDrillResult(result);
      
      // Update streak
      if (result.score >= 7) {
        setCurrentStreak(prev => prev + 1);
      } else {
        setCurrentStreak(0);
      }
    } catch (error) {
      console.error('Error submitting drill response:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetToModeSelect = () => {
    setMode('select');
    setSelectedMeeting(null);
    setSelectedScenario(null);
    setDrillType(null);
    setUserResponse('');
    setScenarioResponse('');
    setDrillResponse('');
    setReplayResults([]);
    setScenarioResult(null);
    setDrillResult(null);
  };

  const getScoreColor = (score: number) => {
    if (score < 4) return 'text-red-400';
    if (score < 7) return 'text-warning';
    return 'text-green-400';
  };

  if (loading) {
    return <Loading message="Loading practice mode..." />;
  }

  // Mode selection screen
  if (mode === 'select') {
    return (
      <div className="space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Practice Mode</h1>
          <p className="text-gray-400 mb-8">
            Sharpen your communication skills with targeted practice exercises
          </p>
          
          {currentStreak > 0 && (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-warning/20 rounded-lg mb-8">
              <span className="text-warning">🔥</span>
              <span className="text-warning font-medium">{currentStreak} drill streak</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => setMode('replay')}>
            <div className="text-center">
              <div className="text-4xl mb-4">🔄</div>
              <h3 className="text-xl font-semibold text-white mb-3">Replay & Improve</h3>
              <p className="text-gray-400 text-sm">
                Pick a real meeting and practice improved responses to your actual conversations.
              </p>
            </div>
          </Card>

          <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => setMode('scenario')}>
            <div className="text-center">
              <div className="text-4xl mb-4">🎯</div>
              <h3 className="text-xl font-semibold text-white mb-3">Scenario Drill</h3>
              <p className="text-gray-400 text-sm">
                Focused practice on your weakest areas: <strong>Audience Tailoring</strong> and <strong>Closing Specificity</strong>.
              </p>
            </div>
          </Card>

          <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => setMode('drill')}>
            <div className="text-center">
              <div className="text-4xl mb-4">⚡</div>
              <h3 className="text-xl font-semibold text-white mb-3">Quick Drill</h3>
              <p className="text-gray-400 text-sm">
                Timed exercises for specific skills. 1-3 minutes each. Build your streak!
              </p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // Replay mode
  if (mode === 'replay') {
    if (!selectedMeeting) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-white">Replay & Improve</h1>
            <button 
              onClick={resetToModeSelect}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              ← Back
            </button>
          </div>
          
          <Card title="Select a Meeting to Practice">
            <div className="space-y-4">
              {replayMeetings.map(meeting => (
                <div 
                  key={meeting.id}
                  className="p-4 bg-surface-light rounded-lg cursor-pointer hover:bg-opacity-80 transition-colors"
                  onClick={() => startReplayPractice(meeting)}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-white mb-1">
                        {meeting.meeting_type.charAt(0).toUpperCase() + meeting.meeting_type.slice(1)} Meeting
                      </h3>
                      <p className="text-sm text-gray-400">
                        {new Date(meeting.date).toLocaleDateString()} • {meeting.duration_minutes}m • {meeting.participants}
                      </p>
                    </div>
                    <div className="text-primary text-sm">
                      Practice →
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      );
    }

    // Replay practice interface
    const currentSegment = speakerSegments[currentSegmentIndex];
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">Replay Practice</h1>
          <button 
            onClick={resetToModeSelect}
            className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
          >
            ← Back
          </button>
        </div>
        
        <Card title={`Meeting: ${selectedMeeting.meeting_type} • ${selectedMeeting.participants}`}>
          <div className="mb-4">
            <div className="text-sm text-gray-400 mb-2">
              Segment {currentSegmentIndex + 1} of {speakerSegments.length}
            </div>
            <div className="bg-surface-light p-4 rounded-lg mb-4">
              <div className="text-sm text-primary mb-2">Context:</div>
              <div className="text-gray-300">
                {currentSegment?.text || 'Loading segment...'}
              </div>
            </div>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                How would you improve this response?
              </label>
              <textarea
                value={userResponse}
                onChange={(e) => setUserResponse(e.target.value)}
                className="w-full h-32 px-3 py-2 bg-surface border border-surface-light rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-primary"
                placeholder="Type your improved response here..."
              />
            </div>
            
            <button
              onClick={submitReplayResponse}
              disabled={!userResponse.trim() || loading}
              className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Scoring...' : 'Submit Response'}
            </button>
          </div>
        </Card>

        {replayResults.length > 0 && (
          <Card title="Your Results">
            <div className="space-y-4">
              {replayResults.map((result, index) => (
                <div key={index} className="p-4 bg-surface-light rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-white">Response {index + 1}</span>
                    <span className={`text-xl font-bold ${getScoreColor(result.score)}`}>
                      {result.score}/10
                    </span>
                  </div>
                  <p className="text-gray-300 text-sm mb-2">{result.feedback}</p>
                  <div className="text-xs text-gray-400">
                    Suggestions: {result.suggestions.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    );
  }

  // Scenario mode
  if (mode === 'scenario') {
    if (!selectedScenario) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-white">Scenario Drill</h1>
            <button 
              onClick={resetToModeSelect}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              ← Back
            </button>
          </div>
          
          <Card title="Choose Your Challenge">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenarios.map(scenario => (
                <div 
                  key={scenario.id}
                  className="p-4 bg-surface-light rounded-lg cursor-pointer hover:bg-opacity-80 transition-colors"
                  onClick={() => setSelectedScenario(scenario)}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-medium text-white">{scenario.title}</h3>
                    <span className={`text-xs px-2 py-1 rounded ${
                      scenario.difficulty === 'easy' ? 'bg-green-500/20 text-green-400' :
                      scenario.difficulty === 'medium' ? 'bg-warning/20 text-warning' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {scenario.difficulty}
                    </span>
                  </div>
                  <p className="text-sm text-gray-400">{scenario.context}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      );
    }

    // Scenario practice interface
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">Scenario Practice</h1>
          <button 
            onClick={() => setSelectedScenario(null)}
            className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
          >
            ← Back to Scenarios
          </button>
        </div>
        
        <Card title={selectedScenario.title}>
          <div className="space-y-4">
            <div className="bg-surface-light p-4 rounded-lg">
              <div className="text-sm text-primary mb-2">Context:</div>
              <div className="text-gray-300 mb-2">{selectedScenario.context}</div>
              <div className="text-sm text-primary mb-2">Your Task:</div>
              <div className="text-white">{selectedScenario.prompt}</div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Your Response:
              </label>
              <textarea
                value={scenarioResponse}
                onChange={(e) => setScenarioResponse(e.target.value)}
                className="w-full h-32 px-3 py-2 bg-surface border border-surface-light rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-primary"
                placeholder="Type your response here..."
                disabled={!!scenarioResult}
              />
            </div>
            
            {!scenarioResult ? (
              <button
                onClick={submitScenarioResponse}
                disabled={!scenarioResponse.trim() || loading}
                className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Scoring...' : 'Submit Response'}
              </button>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-surface-light rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-white font-medium">Your Score</span>
                    <span className={`text-2xl font-bold ${getScoreColor(scenarioResult.score)}`}>
                      {scenarioResult.score}/10
                    </span>
                  </div>
                  <p className="text-gray-300 mb-3">{scenarioResult.feedback}</p>
                  
                  <div className="mb-3">
                    <div className="text-sm text-primary mb-2">Suggestions for improvement:</div>
                    <ul className="text-sm text-gray-400 space-y-1">
                      {scenarioResult.suggestions.map((suggestion, index) => (
                        <li key={index}>• {suggestion}</li>
                      ))}
                    </ul>
                  </div>
                  
                  <div>
                    <div className="text-sm text-primary mb-2">Improved version:</div>
                    <div className="text-gray-300 text-sm bg-surface p-3 rounded">
                      {scenarioResult.improved_version}
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <button
                    onClick={() => setSelectedScenario(null)}
                    className="px-6 py-2 bg-surface border border-surface-light text-white rounded-lg hover:bg-surface-light"
                  >
                    Try Another Scenario
                  </button>
                  <button
                    onClick={resetToModeSelect}
                    className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-blue-600"
                  >
                    Back to Practice Menu
                  </button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  // Drill mode
  if (mode === 'drill') {
    if (!drillType) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Quick Drill</h1>
              {currentStreak > 0 && (
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-warning">🔥</span>
                  <span className="text-warning text-sm">{currentStreak} streak</span>
                </div>
              )}
            </div>
            <button 
              onClick={resetToModeSelect}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              ← Back
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => startDrill('sixty_second')}>
              <div className="text-center">
                <div className="text-2xl mb-2">⏱️</div>
                <h3 className="text-lg font-semibold text-white mb-2">60-Second Update</h3>
                <p className="text-gray-400 text-sm">Explain a topic clearly in under 60 seconds</p>
              </div>
            </Card>

            <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => startDrill('close_it')}>
              <div className="text-center">
                <div className="text-2xl mb-2">✅</div>
                <h3 className="text-lg font-semibold text-white mb-2">Close It</h3>
                <p className="text-gray-400 text-sm">Perfect meeting close with specific next steps</p>
              </div>
            </Card>

            <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => startDrill('flip_it')}>
              <div className="text-center">
                <div className="text-2xl mb-2">🔄</div>
                <h3 className="text-lg font-semibold text-white mb-2">Flip It</h3>
                <p className="text-gray-400 text-sm">Make self-focused statements audience-focused</p>
              </div>
            </Card>

            <Card className="cursor-pointer hover:bg-surface-light transition-colors" onClick={() => startDrill('filler_purge')}>
              <div className="text-center">
                <div className="text-2xl mb-2">🎯</div>
                <h3 className="text-lg font-semibold text-white mb-2">Filler Purge</h3>
                <p className="text-gray-400 text-sm">Respond without um, uh, like, you know</p>
              </div>
            </Card>
          </div>
        </div>
      );
    }

    // Drill practice interface
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-white">
              {drillType === 'sixty_second' ? '60-Second Update' :
               drillType === 'close_it' ? 'Close It' :
               drillType === 'flip_it' ? 'Flip It' : 'Filler Purge'}
            </h1>
            {drillType === 'sixty_second' && drillActive && (
              <div className={`text-2xl font-bold ${drillTimer <= 10 ? 'text-red-400' : 'text-warning'}`}>
                {drillTimer}s
              </div>
            )}
          </div>
          <button 
            onClick={() => setDrillType(null)}
            className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
          >
            ← Back to Drills
          </button>
        </div>
        
        <Card>
          <div className="space-y-4">
            <div className="bg-surface-light p-4 rounded-lg">
              <div className="text-white">{drillPrompt}</div>
              {drillType === 'sixty_second' && !drillActive && drillTimer === 60 && (
                <div className="mt-3">
                  <button
                    onClick={() => setDrillActive(true)}
                    className="px-4 py-2 bg-warning text-black font-medium rounded-lg hover:bg-yellow-500"
                  >
                    Start Timer
                  </button>
                </div>
              )}
            </div>
            
            <div>
              <textarea
                value={drillResponse}
                onChange={(e) => setDrillResponse(e.target.value)}
                className="w-full h-32 px-3 py-2 bg-surface border border-surface-light rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-primary"
                placeholder="Type your response here..."
                disabled={drillType === 'sixty_second' && !drillActive && drillTimer === 60}
              />
            </div>
            
            {!drillResult ? (
              <button
                onClick={handleDrillSubmit}
                disabled={!drillResponse.trim() || loading || (drillType === 'sixty_second' && drillActive)}
                className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Scoring...' : 
                 drillType === 'sixty_second' && drillActive ? `${drillTimer}s remaining` : 'Submit Response'}
              </button>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-surface-light rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-white font-medium">Your Score</span>
                    <span className={`text-2xl font-bold ${getScoreColor(drillResult.score)}`}>
                      {drillResult.score}/10
                    </span>
                  </div>
                  <p className="text-gray-300 mb-3">{drillResult.feedback}</p>
                  
                  <div>
                    <div className="text-sm text-primary mb-2">Key improvements:</div>
                    <ul className="text-sm text-gray-400 space-y-1">
                      {drillResult.suggestions.map((suggestion, index) => (
                        <li key={index}>• {suggestion}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <button
                    onClick={() => setDrillType(null)}
                    className="px-6 py-2 bg-surface border border-surface-light text-white rounded-lg hover:bg-surface-light"
                  >
                    Try Another Drill
                  </button>
                  <button
                    onClick={resetToModeSelect}
                    className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-blue-600"
                  >
                    Back to Practice Menu
                  </button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return null;
}
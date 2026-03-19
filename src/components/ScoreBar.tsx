interface ScoreBarProps {
  score: number;
  maxScore?: number;
  className?: string;
  showScore?: boolean;
}

export default function ScoreBar({ score, maxScore = 10, className = '', showScore = true }: ScoreBarProps) {
  const percentage = (score / maxScore) * 100;
  
  // Color based on score
  const getColor = (score: number) => {
    if (score >= 8) return 'bg-green-500';
    if (score >= 6) return 'bg-yellow-500';
    if (score >= 4) return 'bg-orange-500';
    return 'bg-red-500';
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="flex-1 bg-gray-700 rounded-full h-2 overflow-hidden">
        <div 
          className={`h-full transition-all duration-500 ease-out ${getColor(score)}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showScore && (
        <span className="text-sm font-medium text-gray-300 w-8">
          {score.toFixed(1)}
        </span>
      )}
    </div>
  );
}
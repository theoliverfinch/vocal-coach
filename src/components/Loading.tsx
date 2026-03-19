interface LoadingProps {
  message?: string;
  className?: string;
}

export default function Loading({ message = 'Loading...', className = '' }: LoadingProps) {
  return (
    <div className={`flex items-center justify-center p-8 ${className}`}>
      <div className="flex items-center gap-3">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
        <span className="text-gray-400">{message}</span>
      </div>
    </div>
  );
}
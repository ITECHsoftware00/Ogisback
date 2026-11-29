import { Loader2, AlertCircle } from 'lucide-react';
export default function WorkState({loading, error, title, description, action, onRetry}) {
  return <div className="work-state" role={error ? 'alert' : loading ? 'status' : undefined}>{loading ? <><Loader2 size={26} className="animate-spin"/><p>Loading…</p></> : <>{error && <AlertCircle size={24}/>}<h3>{error ? 'Something went wrong' : title}</h3><p>{error || description}</p>{onRetry && error ? <button type="button" className="btn btn-outline btn-md" onClick={onRetry}>Try again</button> : action}</>}</div>;
}

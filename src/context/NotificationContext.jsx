import { createContext, useContext } from 'react';
import { useAuth } from './AuthContext';
import { useNotifications } from '../hooks/useRealtime';
const Context = createContext(null);
export function NotificationProvider({children}) {
  const {user} = useAuth();
  return <Session key={user?.id || 'guest'} userId={user?.id}>{children}</Session>;
}
function Session({userId,children}) {
  const value = useNotifications(userId);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useSiteNotifications = () => useContext(Context);

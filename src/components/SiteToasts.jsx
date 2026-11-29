import toast, { Toaster, resolveValue } from 'react-hot-toast';
import { Check, CircleAlert, Bell, LoaderCircle, X } from 'lucide-react';
import './notifications.css';

export default function SiteToasts() {
  return <Toaster position="top-right" toastOptions={{duration:4500,error:{duration:6500}}}>
    {item => {
      const Icon = {success:Check,error:CircleAlert,loading:LoaderCircle}[item.type] || Bell;
      const message = resolveValue(item.message,item);
      const technical = item.type === 'error' && typeof message === 'string' && /row.level security|violates .*constraint|PGRST|schema cache/i.test(message);
      return <div className="site-toast" data-kind={item.type} style={{opacity:item.visible?1:0}}>
        <span className="notice-icon"><Icon size={19}/></span>
        <span {...item.ariaProps}>{technical?'We couldn’t complete that action. Refresh the page and try again.':message}</span>
        <button aria-label="Dismiss notification" onClick={()=>toast.dismiss(item.id)}><X size={16}/></button>
      </div>;
    }}
  </Toaster>;
}

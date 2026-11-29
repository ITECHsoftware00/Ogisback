import { useState } from 'react';
export default function WorkAvatar({src, name = 'Brand'}) {
  const [failed, setFailed] = useState(false);
  return <span className="work-avatar">{src && !failed ? <img src={src} alt="" onError={()=>setFailed(true)}/> : name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()}</span>;
}

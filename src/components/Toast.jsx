import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';

/** Shows a one-off message passed through navigation state: navigate(to, { state: { toast: '...' } }). */
export default function Toast() {
  const { state, pathname, search } = useLocation();
  const navigate = useNavigate();
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (state?.toast) {
      setMsg(state.toast);
      navigate(pathname + search, { replace: true, state: {} });
    }
  }, [state, pathname, search, navigate]);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(''), 3500);
    return () => clearTimeout(t);
  }, [msg]);

  if (!msg) return null;
  return <div className="toast" role="status"><Icon name="check_circle" />{msg}</div>;
}

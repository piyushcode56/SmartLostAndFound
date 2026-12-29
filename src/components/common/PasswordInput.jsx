// A password box with an eye button to show or hide what you typed.
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

export default function PasswordInput(props) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <span className="password">
      <input {...props} type={show ? 'text' : 'password'} />
      <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        <Icon size={18} />
      </button>
    </span>
  );
}

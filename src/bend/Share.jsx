import React, { useState } from 'react';

// Copies a link, or shows it to copy by hand when the browser won't allow that.
const Share = ({ label, url, main = false }) => {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = url();
    try {
      await navigator.clipboard.writeText(text);
      setLink('');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setLink(text);
    }
  };
  return (
    <>
      <button type="button" className={`bend-button ${main ? 'is-main' : ''}`} onClick={share}>{copied ? 'Link copied' : label}</button>
      {link && <input className="bend-link" readOnly value={link} aria-label="Link" onFocus={(e) => e.target.select()} />}
    </>
  );
};

export default Share;

export default function Loading() {
  return (
    <div
      style={{
        maxWidth: 'var(--container-max)',
        width: '100%',
        margin: '0 auto',
        padding: '2.5rem var(--container-gutter) 4rem',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
      }}
      aria-busy="true"
      aria-label="Loading page content"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: '520px' }}>
        <div className="skeleton" style={{ width: '130px', height: '24px', borderRadius: '999px' }} />
        <div className="skeleton" style={{ width: '82%', height: '38px', borderRadius: '10px' }} />
        <div className="skeleton" style={{ width: '64%', height: '18px', borderRadius: '6px' }} />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--surface-border)',
              borderRadius: '14px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '10px' }} />
            <div className="skeleton" style={{ width: '70%', height: '20px', borderRadius: '6px' }} />
            <div className="skeleton" style={{ width: '100%', height: '14px', borderRadius: '4px' }} />
            <div className="skeleton" style={{ width: '85%', height: '14px', borderRadius: '4px' }} />
          </div>
        ))}
      </div>
    </div>
  );
}

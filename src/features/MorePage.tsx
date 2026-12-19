import { useLang, useT } from '../i18n/i18n';
export function MorePage() {
  const t = useT(); const { lang, set } = useLang();
  return (
    <>
      <h1>{t('more')}</h1>
      <p className="sub">{t('moreHint')}</p>
      <div className="card">
        <strong>{t('settings')}</strong>
        <p className="sub" style={{ marginTop: 8 }}>{t('language')}</p>
        <div className="tabs">
          <button className={'chip' + (lang === 'ar' ? ' on' : '')} onClick={() => set('ar')}>{t('arabic')}</button>
          <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => set('en')}>{t('english')}</button>
        </div>
      </div>
    </>
  );
}
export function LibraryPage() {
  const t = useT();
  return (<><h1>{t('library')}</h1><div className="empty"><p>{t('libraryHint')}</p></div></>);
}

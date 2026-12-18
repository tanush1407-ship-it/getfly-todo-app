import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'

const filters = [
  { id: 'all', label: 'All tasks', icon: '▦' },
  { id: 'pending', label: 'Pending', icon: '◷' },
  { id: 'upcoming', label: 'Upcoming', icon: '◷' },
  { id: 'overdue', label: 'Overdue', icon: '!' },
  { id: 'completed', label: 'Completed', icon: '✓' }
]

function initials(name = '') { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() }
function dateLabel(value) {
  if (!value) return 'No due date'
  const date = new Date(value)
  return `${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [priority, setPriority] = useState('all')
  const [search, setSearch] = useState('')
  const [tasks, setTasks] = useState([])
  const [summary, setSummary] = useState({ total: 0, completed: 0, open: 0, overdue: 0, upcoming: 0 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [taskEditor, setTaskEditor] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => { api('/auth/me').then(({ user }) => setUser(user)).catch(() => {}).finally(() => setAuthLoading(false)) }, [])

  const load = useCallback(async () => {
    if (!user) return
    setError('')
    try {
      const params = new URLSearchParams({ status: filter, priority, search })
      const [taskData, summaryData] = await Promise.all([api(`/tasks?${params}`), api('/tasks/summary')])
      setTasks(taskData.tasks)
      setSummary(summaryData.summary)
    } catch (err) { setError(err.message) }
  }, [user, filter, priority, search])

  useEffect(() => {
    const timer = setTimeout(load, search ? 250 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 2600); return () => clearTimeout(timer) }, [toast])

  async function authenticate(mode, values) {
    setBusy(true); setError('')
    try {
      const { user } = await api(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(values) })
      setUser(user); setToast(mode === 'register' ? 'Your workspace is ready.' : 'Welcome back.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }) } finally { setUser(null); setTasks([]); setSummary({ total: 0, completed: 0, open: 0, overdue: 0, upcoming: 0 }) }
  }

  async function saveTask(values) {
    setBusy(true)
    try {
      if (taskEditor?._id) await api(`/tasks/${taskEditor._id}`, { method: 'PATCH', body: JSON.stringify(values) })
      else await api('/tasks', { method: 'POST', body: JSON.stringify(values) })
      setTaskEditor(null); setToast(taskEditor?._id ? 'Task updated.' : 'Task added.'); await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function toggleTask(task) {
    try { await api(`/tasks/${task._id}/status`, { method: 'PATCH', body: JSON.stringify({ completed: !task.completedAt }) }); await load() }
    catch (err) { setError(err.message) }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return
    try { await api(`/tasks/${task._id}`, { method: 'DELETE' }); setToast('Task deleted.'); await load() }
    catch (err) { setError(err.message) }
  }

  async function saveProfile(values) {
    const { user: updated } = await api('/auth/profile', { method: 'PATCH', body: JSON.stringify(values) })
    setUser(updated); setToast('Profile updated.')
  }

  async function changePassword(values) {
    await api('/auth/change-password', { method: 'POST', body: JSON.stringify(values) })
    setToast('Password changed successfully.')
  }

  const greeting = useMemo(() => {
    const hour = new Date().getHours()
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  }, [])

  if (authLoading) return <div className="splash"><div className="brand-mark">g</div><span>Getting things ready…</span></div>
  if (!user) return <AuthScreen onSubmit={authenticate} error={error} busy={busy} />

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">g</div><span>getfly<span className="brand-light">tasks</span></span></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Task views">
        {filters.map((item) => <button className={`nav-item ${filter === item.id ? 'active' : ''}`} key={item.id} onClick={() => setFilter(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}{item.id === 'overdue' && summary.overdue > 0 && <span className="nav-count">{summary.overdue}</span>}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><div className="tip-spark">✦</div><strong>Make room for focus</strong><p>Small steps add up to meaningful progress.</p></div><button className="profile-row" onClick={() => setProfileOpen(true)}><span className="avatar">{initials(user.name)}</span><span className="profile-copy"><strong>{user.name}</strong><small>Personal workspace</small></span><span className="more">•••</span></button></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="crumb-sep">/</span><strong>{filters.find((item) => item.id === filter)?.label}</strong></div><div className="top-actions"><span className="today-label">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><button className="icon-button profile-trigger" onClick={() => setProfileOpen(true)} aria-label="Open profile">{initials(user.name)}</button></div></header>
      <div className="content-wrap">
        <section className="welcome-row"><div><div className="eyebrow">YOUR PERSONAL SPACE</div><h1>{greeting}, {user.name.split(' ')[0]} <span className="wave">✦</span></h1><p className="subheading">A little progress each day adds up to big results.</p></div><button className="button button-primary" onClick={() => setTaskEditor({})}><span className="button-plus">+</span> New task</button></section>
        {error && <div className="alert" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
        <section className="stats-grid" aria-label="Task overview">
          <StatCard label="Pending" value={summary.open} icon="◷" tone="purple" detail="Ready when you are" />
          <StatCard label="Completed" value={summary.completed} icon="✓" tone="green" detail="Look at you go" />
          <StatCard label="Due soon" value={summary.upcoming} icon="⌁" tone="blue" detail="Coming up in 7 days" />
          <StatCard label="Overdue" value={summary.overdue} icon="!" tone="orange" detail={summary.overdue ? 'A good time to check in' : 'You’re all caught up'} />
        </section>
        <section className="task-section">
          <div className="section-heading"><div><h2>{filters.find((item) => item.id === filter)?.label}</h2><span className="task-total">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span></div><button className="button button-outline small-new" onClick={() => setTaskEditor({})}>＋ <span>Add task</span></button></div>
          <div className="toolbar"><label className="search-box"><span className="search-icon">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks…" aria-label="Search tasks" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label><label className="select-wrap"><span className="filter-symbol">☷</span><select value={priority} onChange={(event) => setPriority(event.target.value)} aria-label="Filter by priority"><option value="all">All priorities</option><option value="high">High priority</option><option value="medium">Medium priority</option><option value="low">Low priority</option></select></label></div>
          <div className="task-list">{tasks.length ? tasks.map((task) => <TaskCard key={task._id} task={task} onToggle={toggleTask} onEdit={setTaskEditor} onDelete={deleteTask} />) : <EmptyState filter={filter} search={search} onAdd={() => setTaskEditor({})} />}</div>
          <div className="list-footer"><span>Showing {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span><span className="secure-note"><span>●</span> Just for you</span></div>
        </section>
        <footer className="app-footer"><span>Made for a little more focus.</span><span>GetFly Tasks <span className="footer-dot">·</span> Personal workspace</span></footer>
      </div>
    </main>
    {taskEditor && <TaskDialog task={taskEditor._id ? taskEditor : null} onClose={() => setTaskEditor(null)} onSave={saveTask} busy={busy} />}
    {profileOpen && <ProfileDialog user={user} onClose={() => setProfileOpen(false)} onSave={saveProfile} onPassword={changePassword} onLogout={logout} />}
    {toast && <div className="toast" role="status"><span>✓</span>{toast}</div>}
  </div>
}

function StatCard({ label, value, icon, tone, detail }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-content"><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div></div><span className={`stat-accent ${tone}`}></span></article>
}

function TaskCard({ task, onToggle, onEdit, onDelete }) {
  const done = Boolean(task.completedAt)
  const due = task.dueAt ? new Date(task.dueAt) : null
  const overdue = !done && due && due < new Date()
  return <article className={`task-card ${done ? 'is-done' : ''}`}>
    <button className={`check-button ${done ? 'checked' : ''}`} onClick={() => onToggle(task)} aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}>{done ? '✓' : ''}</button>
    <div className="task-main"><div className="task-title-row"><h3>{task.title}</h3>{overdue && <span className="status-pill overdue-pill">Overdue</span>}</div>{task.description && <p className="task-description">{task.description}</p>}<div className="task-meta"><span className={`priority-pill priority-${task.priority}`}><i></i>{task.priority} priority</span><span className={`due-meta ${overdue ? 'is-overdue' : ''}`}><span className="tiny-calendar">▦</span>{dateLabel(task.dueAt)}</span></div></div>
    <div className="task-actions"><button className="task-action" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`} title="Edit task">✎</button><button className="task-action delete-action" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`} title="Delete task">×</button></div>
  </article>
}

function EmptyState({ filter, search, onAdd }) {
  const message = search ? 'No tasks match your search.' : filter === 'completed' ? 'Completed tasks will show up here.' : filter === 'overdue' ? 'Nothing overdue. Nice work!' : filter === 'upcoming' ? 'Nothing due soon. Enjoy the breathing room.' : 'A fresh page. What would you like to get done?'
  return <div className="empty-state"><div className="empty-illustration"><span>✓</span><i>✦</i></div><h3>{search ? 'No matches found' : 'Nothing on your plate'}</h3><p>{message}</p>{filter !== 'completed' && <button className="button button-outline" onClick={onAdd}>＋ Add your first task</button>}</div>
}

function AuthScreen({ onSubmit, error, busy }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  return <div className="auth-page"><div className="auth-decoration decor-one"></div><div className="auth-decoration decor-two"></div><div className="auth-panel"><div className="brand auth-brand"><div className="brand-mark">g</div><span>getfly<span className="brand-light">tasks</span></span></div><div className="auth-content"><div className="eyebrow">A CLEARER HEAD STARTS HERE</div><h1>{mode === 'login' ? 'Welcome back' : 'Make space for what matters'}</h1><p className="auth-subtitle">{mode === 'login' ? 'Sign in to your personal workspace.' : 'Create your account and get things moving.'}</p>
      {error && <div className="alert auth-alert" role="alert">{error}</div>}
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); onSubmit(mode, mode === 'login' ? { email, password } : { name, email, password }) }}>
        {mode === 'register' && <label>Your name<input autoComplete="name" required minLength="2" maxLength="80" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sam Taylor" /></label>}
        <label>Email address<input autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label>Password<input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength="8" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
        <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}<span>→</span></button>
      </form><p className="auth-switch">{mode === 'login' ? 'New to GetFly?' : 'Already have an account?'} <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p></div><div className="auth-bottom"><span>✦</span> Your tasks stay yours. Always.</div></div><div className="auth-side"><div className="auth-side-content"><div className="mini-orbit"><span>✓</span><i>✦</i></div><h2>Focus on the next<br />right thing.</h2><p>Bring your day into focus with a simple space built around you.</p><div className="auth-side-dots"><i></i><i></i><i></i></div></div></div></div>
}

function TaskDialog({ task, onClose, onSave, busy }) {
  const [title, setTitle] = useState(task?.title || '')
  const [description, setDescription] = useState(task?.description || '')
  const [priority, setPriority] = useState(task?.priority || 'medium')
  const [dueAt, setDueAt] = useState(task?.dueAt ? new Date(new Date(task.dueAt).getTime() - new Date(task.dueAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="task-dialog-title"><div className="dialog-header"><div><div className="eyebrow">YOUR TASK</div><h2 id="task-dialog-title">{task ? 'Edit task' : 'Create a task'}</h2></div><button className="close-button" onClick={onClose} aria-label="Close">×</button></div><form onSubmit={(event) => { event.preventDefault(); onSave({ title, description, priority, dueAt: dueAt ? new Date(dueAt).toISOString() : null }) }}><label className="field-label">Task title<input autoFocus required maxLength="120" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs to get done?" /></label><label className="field-label">Description <span className="optional">Optional</span><textarea rows="3" maxLength="2000" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a few details…" /></label><div className="form-row"><label className="field-label">Priority<select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label className="field-label">Due date & time <span className="optional">Optional</span><input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label></div><div className="dialog-footer"><button className="button button-text" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button></div></form></section></div>
}

function ProfileDialog({ user, onClose, onSave, onPassword, onLogout }) {
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action) { setBusy(true); setMessage(''); try { await action(); if (action === save) onClose() } catch (error) { setMessage(error.message) } finally { setBusy(false) } }
  const save = () => onSave({ name, email })
  const password = () => onPassword({ currentPassword, newPassword })
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="dialog profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title"><div className="dialog-header"><div><div className="eyebrow">ACCOUNT SETTINGS</div><h2 id="profile-title">Your profile</h2></div><button className="close-button" onClick={onClose} aria-label="Close">×</button></div><div className="profile-identity"><span className="avatar large-avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><span>{user.email}</span></div></div>{message && <div className="alert">{message}</div>}<form onSubmit={(event) => { event.preventDefault(); run(save) }}><h3>Personal details</h3><div className="form-row"><label className="field-label">Name<input required minLength="2" maxLength="80" value={name} onChange={(event) => setName(event.target.value)} /></label><label className="field-label">Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label></div><button className="button button-primary" disabled={busy}>Save profile</button></form><form className="password-form" onSubmit={(event) => { event.preventDefault(); run(password) }}><h3>Change password</h3><div className="form-row"><label className="field-label">Current password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label className="field-label">New password<input required minLength="8" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label></div><button className="button button-outline" disabled={busy}>Update password</button></form><div className="dialog-footer profile-footer"><button className="button button-danger" onClick={onLogout}>Sign out</button><button className="button button-text" onClick={onClose}>Done</button></div></section></div>
}

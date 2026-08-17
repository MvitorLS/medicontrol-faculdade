import { useState, useEffect } from 'react';
import { 
  Pill, Plus, Check, Clock, Trash2, LogOut, User, Lock, Mail, HeartPulse, Sparkles, AlertCircle
} from 'lucide-react';

const API_URL = 'http://localhost:3001/api';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [usuario, setUsuario] = useState(null);
  const [medicamentos, setMedicamentos] = useState([]);
  const [carregando, setCarregando] = useState(false);

  // Estados de Auth
  const [isLogin, setIsLogin] = useState(true);
  const [authNome, setAuthNome] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authSenha, setAuthSenha] = useState('');
  const [authErro, setAuthErro] = useState('');

  // Estados do Modal de Novo Medicamento
  const [modalAberto, setModalAberto] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novaDosagem, setNovaDosagem] = useState('');
  const [novoHorario, setNovoHorario] = useState('08:00');
  const [novaFrequencia, setNovaFrequencia] = useState('1x ao dia');
  const [novasInstrucoes, setNovasInstrucoes] = useState('');

  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
      carregarUsuario();
      carregarMedicamentos();
    } else {
      localStorage.removeItem('token');
      setUsuario(null);
      setMedicamentos([]);
    }
  }, [token]);

  async function carregarUsuario() {
    try {
      const res = await fetch(`${API_URL}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUsuario(data);
      } else {
        deslogar();
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function carregarMedicamentos() {
    setCarregando(true);
    try {
      const res = await fetch(`${API_URL}/medicamentos`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMedicamentos(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCarregando(false);
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setAuthErro('');
    const rota = isLogin ? '/auth/login' : '/auth/register';
    const body = isLogin ? { email: authEmail, senha: authSenha } : { nome: authNome, email: authEmail, senha: authSenha };

    try {
      const res = await fetch(`${API_URL}${rota}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        setUsuario(data.usuario);
      } else {
        setAuthErro(data.mensagem || 'Erro na autenticação.');
      }
    } catch (err) {
      setAuthErro('Não foi possível conectar ao servidor backend.');
    }
  }

  function deslogar() {
    setToken('');
    localStorage.removeItem('token');
  }

  async function handleCriarMedicamento(e) {
    e.preventDefault();
    if (!novoNome || !novaDosagem || !novoHorario) return;

    try {
      const res = await fetch(`${API_URL}/medicamentos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          nome: novoNome,
          dosagem: novaDosagem,
          horario: novoHorario,
          frequencia: novaFrequencia,
          instrucoes: novasInstrucoes
        })
      });

      if (res.ok) {
        setModalAberto(false);
        setNovoNome('');
        setNovaDosagem('');
        setNovoHorario('08:00');
        setNovaFrequencia('1x ao dia');
        setNovasInstrucoes('');
        carregarMedicamentos();
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function alternarTomado(id) {
    try {
      const res = await fetch(`${API_URL}/medicamentos/${id}/tomar`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        carregarMedicamentos();
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function excluirMedicamento(id) {
    if (!confirm('Deseja realmente remover este medicamento?')) return;
    try {
      const res = await fetch(`${API_URL}/medicamentos/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        carregarMedicamentos();
      }
    } catch (e) {
      console.error(e);
    }
  }

  // Estatísticas do Dia
  const totalMeds = medicamentos.length;
  const tomadosHoje = medicamentos.filter(m => m.tomadoHoje).length;
  const percentual = totalMeds > 0 ? Math.round((tomadosHoje / totalMeds) * 100) : 0;

  // TELA DE LOGIN / CADASTRO
  if (!token) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
            <div className="brand-icon" style={{ width: '48px', height: '48px' }}>
              <HeartPulse size={28} />
            </div>
          </div>
          <h1 className="auth-title">MediControl</h1>
          <p className="auth-subtitle">
            {isLogin ? 'Entre para gerenciar seus medicamentos' : 'Crie sua conta e organize seus remédios'}
          </p>

          {authErro && (
            <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={16} />
              <span>{authErro}</span>
            </div>
          )}

          <form onSubmit={handleAuth}>
            {!isLogin && (
              <div className="form-group">
                <label className="form-label">Nome Completo</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Ex: Matheus Vitor"
                  value={authNome}
                  onChange={e => setAuthNome(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">E-mail</label>
              <input 
                type="email" 
                className="form-control" 
                placeholder="seuemail@exemplo.com"
                value={authEmail}
                onChange={e => setAuthEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Senha</label>
              <input 
                type="password" 
                className="form-control" 
                placeholder="••••••••"
                value={authSenha}
                onChange={e => setAuthSenha(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }}>
              {isLogin ? 'Entrar no Sistema' : 'Criar Minha Conta'}
            </button>
          </form>

          <div className="auth-toggle">
            {isLogin ? (
              <span>Não tem uma conta? <a onClick={() => { setIsLogin(false); setAuthErro(''); }}>Cadastre-se</a></span>
            ) : (
              <span>Já possui conta? <a onClick={() => { setIsLogin(true); setAuthErro(''); }}>Fazer Login</a></span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // TELA PRINCIPAL (DASHBOARD)
  return (
    <div className="app-container">
      {/* Navbar */}
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <HeartPulse size={22} />
          </div>
          <span>MediControl</span>
        </div>
        <div className="user-menu">
          <div className="user-info">
            Olá, <span className="user-name">{usuario?.nome || 'Usuário'}</span>
          </div>
          <button className="btn btn-outline btn-sm" onClick={deslogar} title="Sair do sistema">
            <LogOut size={16} />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Card de Progresso */}
      <div className="progress-card">
        <div className="progress-header">
          <div>
            <span style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.85 }}>Resumo Diário</span>
            <div className="progress-title">Progresso do Tratamento</div>
          </div>
          <div className="progress-pct">{percentual}%</div>
        </div>
        <div className="progress-bar-bg">
          <div className="progress-bar-fill" style={{ width: `${percentual}%` }}></div>
        </div>
        <div className="progress-stats">
          {totalMeds === 0 
            ? 'Cadastre seus medicamentos para começar o acompanhamento.'
            : `${tomadosHoje} de ${totalMeds} doses tomadas hoje.`}
        </div>
      </div>

      {/* Cabeçalho da Lista */}
      <div className="section-header">
        <h2 className="section-title">Medicamentos de Hoje</h2>
        <button className="btn btn-primary" onClick={() => setModalAberto(true)}>
          <Plus size={18} />
          <span>Novo Medicamento</span>
        </button>
      </div>

      {/* Grade de Medicamentos */}
      {carregando ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>Carregando dados do Supabase...</div>
      ) : medicamentos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'white', borderRadius: '14px', border: '1px dashed #cbd5e1' }}>
          <Pill size={40} color="#94a3b8" style={{ marginBottom: '12px' }} />
          <h3 style={{ fontSize: '1.1rem', color: '#334155', marginBottom: '6px' }}>Nenhum medicamento cadastrado</h3>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '20px' }}>Clique no botão acima para adicionar o primeiro remédio do seu tratamento.</p>
          <button className="btn btn-primary" onClick={() => setModalAberto(true)}>
            <Plus size={18} />
            <span>Adicionar Remédio</span>
          </button>
        </div>
      ) : (
        <div className="meds-grid">
          {medicamentos.map(med => (
            <div key={med.id} className={`med-card ${med.tomadoHoje ? 'tomado' : ''}`}>
              <div>
                <div className="med-card-header">
                  <div>
                    <h3 className="med-name">{med.nome}</h3>
                    <span className="med-dosage">{med.dosagem}</span>
                  </div>
                  <button 
                    className="btn btn-danger btn-sm" 
                    onClick={() => excluirMedicamento(med.id)}
                    title="Excluir medicamento"
                    style={{ padding: '6px' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="med-time">
                  <Clock size={16} />
                  <span>{med.horario} &bull; {med.frequencia}</span>
                </div>

                <div className="med-instructions">
                  {med.instrucoes || 'Sem instruções adicionais.'}
                </div>
              </div>

              <div className="med-card-footer">
                <span style={{ fontSize: '0.8rem', color: med.tomadoHoje ? '#059669' : '#64748b', fontWeight: 600 }}>
                  {med.tomadoHoje ? '✓ Tomado hoje' : 'Pendente'}
                </span>
                <button 
                  className={`btn-check ${med.tomadoHoje ? 'active' : ''}`}
                  onClick={() => alternarTomado(med.id)}
                >
                  <Check size={16} />
                  <span>{med.tomadoHoje ? 'Dose Tomada' : 'Tomar Dose'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Cadastro */}
      {modalAberto && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Novo Medicamento</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setModalAberto(false)}>✕</button>
            </div>

            <form onSubmit={handleCriarMedicamento}>
              <div className="form-group">
                <label className="form-label">Nome do Remédio</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Ex: Losartana Potássica"
                  value={novoNome}
                  onChange={e => setNovoNome(e.target.value)}
                  required 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Dosagem</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="Ex: 50mg"
                    value={novaDosagem}
                    onChange={e => setNovaDosagem(e.target.value)}
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Horário da Dose</label>
                  <input 
                    type="time" 
                    className="form-control" 
                    value={novoHorario}
                    onChange={e => setNovoHorario(e.target.value)}
                    required 
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Frequência</label>
                <select 
                  className="form-control"
                  value={novaFrequencia}
                  onChange={e => setNovaFrequencia(e.target.value)}
                >
                  <option value="1x ao dia">1x ao dia</option>
                  <option value="2x ao dia (12 em 12h)">2x ao dia (12 em 12h)</option>
                  <option value="3x ao dia (8 em 8h)">3x ao dia (8 em 8h)</option>
                  <option value="4x ao dia (6 em 6h)">4x ao dia (6 em 6h)</option>
                  <option value="Em caso de dor / SOS">Em caso de dor / SOS</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Instruções / Observações</label>
                <textarea 
                  className="form-control" 
                  rows="2"
                  placeholder="Ex: Tomar após o café da manhã com bastante água."
                  value={novasInstrucoes}
                  onChange={e => setNovasInstrucoes(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setModalAberto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Salvar Medicamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

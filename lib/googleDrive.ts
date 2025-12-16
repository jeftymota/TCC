// Google Drive Service

// ---------------------------------------------------------------------------
// CONFIGURAÇÃO OBRIGATÓRIA:
// 1. Crie um projeto no Google Cloud Console.
// 2. Habilite a "Google Drive API".
// 3. Em "Tela de permissão OAuth", adicione seu email como "Usuário de Teste".
// 4. Em "Credenciais", crie um "ID do cliente OAuth" (Aplicação Web).
//    - Adicione a URL exata do seu navegador em "Origens JavaScript autorizadas".
// 5. Cole o ID do Cliente e a API Key abaixo.
// ---------------------------------------------------------------------------

const CLIENT_ID: string = '1091498435388-lrqgpik9142tvcovne2fa5t0oemfmn0k.apps.googleusercontent.com'; 
const API_KEY: string = 'AIzaSyCh6z6ESD7Bni_8wtcx34i2W8kYVvicBxo'; 

const SCOPES = 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';

let tokenClient: any;
let gapiInited = false;
let gisInited = false;

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
}

const checkConfig = () => {
  if (CLIENT_ID.includes('SEU_CLIENT_ID_AQUI') || API_KEY === 'SUA_API_KEY_AQUI') return false;
  return true;
};

// --- INICIALIZAÇÃO ---

const initGIS = async (): Promise<void> => {
  if (gisInited) return;

  return new Promise((resolve) => {
    const interval = setInterval(() => {
      if ((window as any).google && (window as any).google.accounts) {
        clearInterval(interval);
        try {
          tokenClient = (window as any).google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            callback: '', // Será definido na hora do request
            error_callback: (err: any) => {
                console.error("Erro GIS:", err);
            }
          });
          gisInited = true;
          console.log("Sistema de Login Google pronto.");
          resolve();
        } catch (err) {
          console.error("Erro fatal GIS", err);
        }
      }
    }, 100);
  });
};

const initGAPI = async (): Promise<void> => {
  if (gapiInited) return;

  return new Promise((resolve) => {
    const interval = setInterval(() => {
      if ((window as any).gapi) {
        clearInterval(interval);
        (window as any).gapi.load('client', async () => {
          try {
            await (window as any).gapi.client.init({
              apiKey: API_KEY,
              discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'],
            });
            gapiInited = true;
            console.log("API do Drive pronta.");
            resolve();
          } catch (err) {
            console.error("Erro GAPI", err);
          }
        });
      }
    }, 100);
  });
};

// MUDANÇA: Não iniciamos o GAPI aqui. Iniciamos apenas o GIS (Login).
// Isso evita que o erro 'storagerelay' apareça no console antes mesmo do usuário tentar logar.
export const initGoogleDrive = async (): Promise<void> => {
  if (!checkConfig()) return;
  await initGIS();
};

// --- LOGIN ---

export const loginWithGoogle = async (): Promise<{ name: string, email: string, picture: string, accessToken: string }> => {
  if (!checkConfig()) throw new Error("Chaves de API não configuradas no código.");
  
  await initGIS();

  console.log("Tentando login. Origem detectada:", window.location.origin);
  
  return new Promise((resolve, reject) => {
    if (!tokenClient) {
        reject("A biblioteca do Google não carregou. Verifique sua conexão ou bloqueadores de popup.");
        return;
    }

    tokenClient.callback = async (resp: any) => {
      if (resp.error) {
        console.error("Erro OAuth Completo:", resp);
        reject(resp);
        return;
      }
      
      const accessToken = resp.access_token;

      // SUCESSO! Agora sim iniciamos o GAPI para usar o Drive
      try {
        if (!gapiInited) await initGAPI();
        if ((window as any).gapi.client) {
           (window as any).gapi.client.setToken({ access_token: accessToken });
        }
      } catch (e) {
        console.warn("Aviso: GAPI falhou ao iniciar, mas login ocorreu. Drive pode não funcionar.", e);
      }

      try {
        const userInfo = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` }
        }).then(res => res.json());

        resolve({
          name: userInfo.name,
          email: userInfo.email,
          picture: userInfo.picture,
          accessToken: accessToken
        });
      } catch (error) {
        reject("Falha ao obter perfil do usuário.");
      }
    };

    // Prompt consent evita loops infinitos de erro
    tokenClient.requestAccessToken({ prompt: 'consent' }); 
  });
};

// --- OPERAÇÕES DO DRIVE ---

export const listPDFFiles = async (): Promise<DriveFile[]> => {
  // Garante que o GAPI está carregado antes de listar
  if (!gapiInited) await initGAPI();
  
  try {
    const response = await (window as any).gapi.client.drive.files.list({
      'pageSize': 20,
      'fields': 'files(id, name, mimeType, size)',
      'q': "mimeType = 'application/pdf' and trashed = false",
    });
    return response.result.files;
  } catch (err) {
    console.error("Erro ao listar arquivos:", err);
    throw err;
  }
};

export const downloadFile = async (fileId: string): Promise<Blob> => {
  if (!gapiInited) await initGAPI();

  const tokenObj = (window as any).gapi.client.getToken();
  const token = tokenObj?.access_token;
  
  if (!token) {
     throw new Error("Sessão expirada. Por favor, faça login novamente.");
  }

  const fetchResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  
  if (!fetchResponse.ok) {
      throw new Error("Não foi possível baixar o arquivo. Verifique as permissões.");
  }
  
  return await fetchResponse.blob();
};
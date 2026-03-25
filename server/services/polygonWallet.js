/**
 * Servicio de wallet Polygon con ethers.js v6.
 * Listo para firmar y enviar transacciones en la red Polygon.
 *
 * NOTA: Las órdenes en Polymarket se envían via CLOB API firmadas con EIP-712.
 * Este módulo provee las primitivas de firma necesarias.
 */
import { ethers } from 'ethers';

let provider = null;
let wallet = null;

export function initWallet() {
  const rpc = process.env.POLYGON_RPC_URL || 'https://polygon-rpc.com';
  provider = new ethers.JsonRpcProvider(rpc);

  if (process.env.PRIVATE_KEY) {
    wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    console.log(`[Wallet] Wallet conectada: ${wallet.address}`);
  } else {
    console.log('[Wallet] Modo solo lectura (sin PRIVATE_KEY)');
  }

  return { provider, wallet };
}

export function getProvider() {
  if (!provider) initWallet();
  return provider;
}

export function getWallet() {
  return wallet;
}

/**
 * Obtiene el balance de USDC en Polygon (dirección del contrato oficial).
 * USDC en Polygon: 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174
 */
export async function getUSDCBalance(address) {
  const USDC_ADDRESS = '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174';
  const ABI = ['function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)'];
  const p = getProvider();
  const contract = new ethers.Contract(USDC_ADDRESS, ABI, p);
  const [balance, decimals] = await Promise.all([contract.balanceOf(address), contract.decimals()]);
  return ethers.formatUnits(balance, decimals);
}

/**
 * Firma un mensaje arbitrario con la wallet configurada.
 * Útil para autenticación en la CLOB API.
 */
export async function signMessage(message) {
  if (!wallet) throw new Error('No hay wallet configurada (falta PRIVATE_KEY)');
  return wallet.signMessage(message);
}

/**
 * Firma datos tipados EIP-712 (requerido por el CLOB de Polymarket).
 */
export async function signTypedData(domain, types, value) {
  if (!wallet) throw new Error('No hay wallet configurada (falta PRIVATE_KEY)');
  return wallet.signTypedData(domain, types, value);
}

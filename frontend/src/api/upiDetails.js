import { API_BASE_URL } from './config';

export const getActiveUpiDetails = async () => {
  const response = await fetch(`${API_BASE_URL}/upi-details/active`);
  return response.json();
};

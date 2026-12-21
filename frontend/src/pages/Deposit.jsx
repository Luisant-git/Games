import { useState, useEffect, useRef } from "react";
import "./Deposit.css";
import { API_BASE_URL } from "../api/config";
import { getPlayerWallet, getAgentWallet } from "../api/wallet";
import { createDeposit, getDepositHistory } from "../api/deposit";
import { uploadFile } from "../api/upload";
import { getSettings } from "../api/settings";
import { getActiveUpiDetails } from "../api/upiDetails";
import toast from "react-hot-toast";

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];

const UpiLogoIcon = () => (
  <svg viewBox="0 0 64 36" width="34" height="20" aria-hidden="true">
    <text
      x="4"
      y="25"
      fill="#4B5563"
      fontSize="19"
      fontWeight="800"
      fontStyle="italic"
      fontFamily="Arial, sans-serif"
    >
      UPI
    </text>
    <polygon points="41,6 52,18 41,30 45,18" fill="#F37021" />
    <polygon points="48,6 59,18 48,30 52,18" fill="#097A3E" />
  </svg>
);

const MiniAppIcons = () => (
  <span className="upi-mini-icons" aria-hidden="true">
    {/* G Pay */}
    <span className="upi-mini-circle" title="Google Pay">
      <svg viewBox="0 0 48 24" width="22" height="12">
        <path fill="#4285F4" d="M15.2 12.2c0-.5 0-.9-.1-1.3H9v2.5h3.5c-.2.8-.6 1.5-1.3 2v1.6h2.1c1.2-1.1 1.9-2.8 1.9-4.8z" />
        <path fill="#34A853" d="M9 18.5c1.7 0 3.2-.6 4.3-1.6l-2.1-1.6c-.6.4-1.3.6-2.2.6-1.7 0-3.1-1.1-3.6-2.7H3.2v1.7C4.3 17 6.5 18.5 9 18.5z" />
        <path fill="#FBBC05" d="M5.4 13.2c-.1-.4-.2-.8-.2-1.2s.1-.8.2-1.2V9.1H3.2C2.8 10 2.5 11 2.5 12s.3 2 .7 2.9l2.2-1.7z" />
        <path fill="#EA4335" d="M9 8.1c.9 0 1.8.3 2.5 1l1.8-1.8C12.2 6.2 10.7 5.5 9 5.5 6.5 5.5 4.3 7 3.2 9.1l2.2 1.7C5.9 9.2 7.3 8.1 9 8.1z" />
        <text
          x="17.5"
          y="16"
          fill="#5F6368"
          fontSize="11.5"
          fontWeight="700"
          fontFamily="Arial, sans-serif"
        >
          Pay
        </text>
      </svg>
    </span>
    {/* PhonePe */}
    <span className="upi-mini-circle" title="PhonePe">
      <svg viewBox="0 0 28 28" width="18" height="18">
        <circle cx="14" cy="14" r="13" fill="#5F259F" />
        <text
          x="14"
          y="19"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14"
          fontWeight="700"
          fontFamily="Arial, sans-serif"
        >
          पे
        </text>
      </svg>
    </span>
    {/* Paytm */}
    <span className="upi-mini-circle" title="Paytm">
      <svg viewBox="0 0 40 20" width="24" height="13">
        <text
          x="20"
          y="14"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fontFamily="Arial, sans-serif"
        >
          <tspan fill="#002970">Pay</tspan>
          <tspan fill="#00BAF2">tm</tspan>
        </text>
      </svg>
    </span>
  </span>
);

const Deposit = () => {
  const [balance, setBalance] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [status, setStatus] = useState(null);
  const [paymentTab, setPaymentTab] = useState("UPI_APPS"); // UPI_APPS | QR_CODE
  const [amount, setAmount] = useState("");
  const [depositHistory, setDepositHistory] = useState([]);
  const [depositSettings, setDepositSettings] = useState(null);
  const [upiDetailsList, setUpiDetailsList] = useState([]);
  const [selectedUpiIndex, setSelectedUpiIndex] = useState(0);
  const [loadingUpi, setLoadingUpi] = useState(true);
  const [showOptional, setShowOptional] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  // UPI Transfer fields
  const [upiId, setUpiId] = useState("");
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [upiAppName, setUpiAppName] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchBalance();
    getAllDepositHistory();
    fetchDepositSettings();
    fetchUpiDetails();

    try {
      const savedUser = JSON.parse(localStorage.getItem("user") || "{}");
      if (savedUser?.phone) setPhone(savedUser.phone);
      if (savedUser?.name) setName(savedUser.name);
    } catch {
      // ignore invalid user JSON
    }
  }, []);

  useEffect(() => {
    if (!screenshotFile) {
      setScreenshotPreview("");
      return;
    }
    const previewUrl = URL.createObjectURL(screenshotFile);
    setScreenshotPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [screenshotFile]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyUpiId = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(true);
    toast.success("UPI ID copied to clipboard!");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const fetchBalance = async () => {
    try {
      const userType = localStorage.getItem("userType");
      const response =
        userType === "agent" ? await getAgentWallet() : await getPlayerWallet();
      const data = await response.json();
      setBalance(data.balance || 0);
    } catch (error) {
      console.error("Error fetching balance:", error);
    }
  };

  const fetchDepositSettings = async () => {
    try {
      const response = await getSettings();
      if (response.success) {
        setDepositSettings(response.data);
      }
    } catch (error) {
      console.error("Error fetching deposit settings:", error);
    }
  };

  const fetchUpiDetails = async () => {
    setLoadingUpi(true);
    try {
      const response = await getActiveUpiDetails();
      if (response.success) {
        setUpiDetailsList(response.data || []);
        setSelectedUpiIndex(0);
      }
    } catch (error) {
      console.error("Error fetching UPI details:", error);
    } finally {
      setLoadingUpi(false);
    }
  };

  const getAllDepositHistory = async () => {
    try {
      const response = await getDepositHistory();
      if (response.success) {
        setDepositHistory(response.data);
      } else {
        toast.error("Failed to fetch deposit history.");
      }
    } catch (error) {
      console.error("Error fetching deposit history:", error);
    }
  };

  const resolveQrUrl = (qrCode) => {
    if (!qrCode) return "";
    if (qrCode.startsWith("http://") || qrCode.startsWith("https://")) {
      return qrCode;
    }
    return `${API_BASE_URL}${qrCode.startsWith("/") ? "" : "/"}${qrCode}`;
  };

  const activeUpi = upiDetailsList[selectedUpiIndex] || null;
  const activeQrUrl = resolveQrUrl(activeUpi?.qrCode);
  const minDeposit = depositSettings?.minimumDepositAmount || 100;

  const handleDownloadQr = async (qrUrl) => {
    try {
      const response = await fetch(qrUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "payment-qr-code.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement("a");
      link.href = qrUrl;
      link.download = "payment-qr-code.png";
      link.target = "_blank";
      link.click();
    }
  };

  const buildUpiPayUri = () => {
    if (!activeUpi?.upiId) return "#";
    const numericAmount = parseFloat(amount);
    const effectiveAmount =
      numericAmount && numericAmount >= minDeposit ? numericAmount : minDeposit;
    const payeeAddress = encodeURIComponent(activeUpi.upiId).replace(/%40/g, "@");
    const payeeName = encodeURIComponent(activeUpi.label || "Wallet Deposit");
    const formattedAmount = encodeURIComponent(effectiveAmount.toFixed(2));
    const note = encodeURIComponent(phone ? `Deposit ${phone}` : "Wallet Deposit");
    return `upi://pay?pa=${payeeAddress}&pn=${payeeName}&am=${formattedAmount}&cu=INR&tn=${note}`;
  };

  const handleUpiRedirectClick = (e) => {
    if (!activeUpi?.upiId) {
      e.preventDefault();
      toast.error("No active UPI ID configured. Please add one in Admin Panel.");
      return;
    }

    const numericAmount = parseFloat(amount);
    if (!numericAmount || numericAmount < minDeposit) {
      e.preventDefault();
      toast.error(`Please enter at least ₹${minDeposit} before paying`);
      document.getElementById("deposit-amount-input")?.focus();
      return;
    }

    toast.success("Opening installed UPI apps... Upload screenshot below after payment.");
  };

  const handleVerifyPayment = async (e) => {
    e.preventDefault();
    setIsVerifying(true);
    setStatus(null);

    try {
      if (!phone.trim()) {
        toast.error("Phone number is required");
        setIsVerifying(false);
        return;
      }
      if (!amount || parseFloat(amount) <= 0) {
        toast.error("Amount is required");
        setIsVerifying(false);
        return;
      }
      if (!screenshotFile) {
        toast.error("Payment screenshot is required");
        setIsVerifying(false);
        return;
      }

      let screenshotUrl = null;
      setUploading(true);

      try {
        const uploadResponse = await uploadFile(screenshotFile);
        screenshotUrl = uploadResponse.filename;
      } catch {
        toast.error("Failed to upload screenshot");
        return;
      } finally {
        setUploading(false);
      }

      const data = {
        transferType: "UPI_TRANSFER",
        transferDetails: {
          upiId,
          transactionId: upiTransactionId,
          upiAppName,
        },
        amount: parseFloat(amount),
        ...(name && { name }),
        ...(phone && { phone }),
        ...(screenshotUrl && { screenshot: screenshotUrl }),
      };

      const response = await createDeposit(data);

      if (response.success) {
        toast.success("Deposit request submitted!");
        setStatus("success");
        resetForm();
        getAllDepositHistory();
      } else {
        setStatus("error");
        toast.error(response.message || "Payment verification failed");
      }
    } catch (err) {
      console.error("Error verifying payment:", err);
      setStatus("error");
      toast.error("Payment verification failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const resetForm = () => {
    setAmount("");
    setUpiId("");
    setUpiTransactionId("");
    setUpiAppName("");
    setScreenshotFile(null);
  };

  const formatTimeToAMPM = (time) => {
    if (!time) return "";
    const [hours, minutes] = time.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  return (
    <div className="deposit-page">
      <div className="app-header">
        <h2>DEPOSIT FUNDS</h2>
      </div>

      <div className="deposit-content">
        <div className="card balance-card">
          <p>Your Current Balance</p>
          <h1>₹{balance.toFixed(2)}</h1>
          {depositSettings && (
            <div className="deposit-meta-pills">
              <span className="meta-pill">
                ⏰ {formatTimeToAMPM(depositSettings.depositStartTime)} -{" "}
                {formatTimeToAMPM(depositSettings.depositEndTime)}
              </span>
              <span className="meta-pill">Min: ₹{minDeposit}</span>
            </div>
          )}
        </div>

        {/* STEP 1: AMOUNT SELECTION */}
        <div className="card step-card">
          <div className="step-header">
            <span className="step-badge">1</span>
            <h3>Enter Deposit Amount</h3>
          </div>
          <div className="amount-input-wrapper">
            <span className="currency-prefix">₹</span>
            <input
              id="deposit-amount-input"
              type="number"
              className="amount-hero-input"
              placeholder={`Enter amount (Min ₹${minDeposit})`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min={minDeposit}
            />
          </div>
          <div className="quick-amounts-grid">
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`quick-amount-chip ${Number(amount) === preset ? "active" : ""
                  }`}
                onClick={() => setAmount(String(preset))}
              >
                ₹{preset.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </div>

        {/* STEP 2: UPI PAYMENT ONLY */}
        <div className="card step-card">
          <div className="step-header">
            <span className="step-badge">2</span>
            <h3>Pay via UPI</h3>
          </div>

          <div className="payment-tabs payment-tabs-two" role="tablist">
            <button
              type="button"
              className={`payment-tab ${paymentTab === "UPI_APPS" ? "active" : ""}`}
              onClick={() => setPaymentTab("UPI_APPS")}
            >
              ⚡ UPI Apps
            </button>
            <button
              type="button"
              className={`payment-tab ${paymentTab === "QR_CODE" ? "active" : ""}`}
              onClick={() => setPaymentTab("QR_CODE")}
            >
              📷 Scan QR
            </button>
          </div>

          {upiDetailsList.length > 1 && (
            <div className="upi-selector">
              {upiDetailsList.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className={`upi-tab-btn ${selectedUpiIndex === index ? "active" : ""
                    }`}
                  onClick={() => setSelectedUpiIndex(index)}
                >
                  {item.label || `UPI ${index + 1}`}
                </button>
              ))}
            </div>
          )}

          {paymentTab === "UPI_APPS" && (
            <div className="upi-apps-panel">
              <p className="panel-helper-text">
                Tap UPI below to pay{" "}
                <strong>{amount ? `₹${amount}` : `min ₹${minDeposit}`}</strong>{" "}
                using any installed UPI app on your phone:
              </p>

              <a
                href={buildUpiPayUri()}
                onClick={handleUpiRedirectClick}
                className="upi-half-circle-redirect"
              >
                <div className="upi-redirect-left-arc">
                  <div className="upi-redirect-icon-circle">
                    <UpiLogoIcon />
                  </div>
                </div>
                <div className="upi-redirect-body">
                  <span className="upi-redirect-title">
                    Pay with UPI{amount ? ` • ₹${amount}` : ""}
                  </span>
                  <div className="upi-redirect-icons-row">
                    <MiniAppIcons />
                    <span className="upi-more-text">&amp; more</span>
                  </div>
                </div>
                <div className="upi-redirect-arrow">
                  <span>Pay Now</span>
                  <span aria-hidden="true">→</span>
                </div>
              </a>

              {loadingUpi ? (
                <p className="upi-note">Loading UPI ID...</p>
              ) : activeUpi ? (
                <div className="upi-id-section">
                  <p className="upi-label">
                    {activeUpi.label ? `${activeUpi.label} — UPI ID:` : "UPI ID:"}
                  </p>
                  <div className="upi-id-container">
                    <span className="upi-id">{activeUpi.upiId}</span>
                    <button
                      type="button"
                      className={`copy-btn ${copied ? "copied" : ""}`}
                      onClick={() => handleCopyUpiId(activeUpi.upiId)}
                    >
                      {copied ? "✅ Copied" : "📋 Copy"}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="upi-note">
                  No active UPI ID configured yet. Add one in Admin → Payments → UPI Details.
                </p>
              )}
            </div>
          )}

          {paymentTab === "QR_CODE" && (
            <div className="qr-section">
              {loadingUpi ? (
                <p className="upi-note">Loading QR code...</p>
              ) : activeUpi ? (
                <>
                  {activeUpi.label && (
                    <p className="upi-account-label">{activeUpi.label}</p>
                  )}
                  {activeQrUrl ? (
                    <>
                      <img
                        src={activeQrUrl}
                        alt="Scan Me to Pay"
                        className="qr-image"
                      />
                      <button
                        type="button"
                        className="download-qr-btn"
                        onClick={() => handleDownloadQr(activeQrUrl)}
                      >
                        📥 Download QR Code
                      </button>
                    </>
                  ) : (
                    <p className="upi-note">
                      No QR image uploaded for this UPI account. Use the UPI ID below or tap UPI Apps.
                    </p>
                  )}
                  <div className="upi-id-section">
                    <p className="upi-label">UPI ID:</p>
                    <div className="upi-id-container">
                      <span className="upi-id">{activeUpi.upiId}</span>
                      <button
                        type="button"
                        className="copy-btn"
                        onClick={() => {
                          navigator.clipboard.writeText(activeUpi.upiId);
                          toast.success("UPI ID copied to clipboard!");
                        }}
                      >
                        📋 Copy
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <p className="upi-note">
                  No active UPI payment details configured yet. Add one in Admin → Payments → UPI Details.
                </p>
              )}
            </div>
          )}
        </div>

        {/* STEP 3: VERIFY PAYMENT */}
        <div className="card step-card">
          <div className="step-header">
            <span className="step-badge">3</span>
            <h3>Verify & Submit Payment</h3>
          </div>

          <form className="verify-form" onSubmit={handleVerifyPayment}>
            <div className="form-group">
              <label>
                Phone Number <span style={{ color: "red" }}>*</span>
              </label>
              <input
                type="tel"
                placeholder="Enter your phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>
                Amount Paid (₹) <span style={{ color: "red" }}>*</span>
              </label>
              <input
                type="number"
                placeholder={`Enter amount deposited (Min: ₹${minDeposit})`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={minDeposit}
                required
              />
            </div>

            <div className="form-group">
              <label>
                Payment Screenshot <span style={{ color: "red" }}>*</span>
              </label>
              <label className="upload-dropzone">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setScreenshotFile(e.target.files[0])}
                  className="hidden-file-input"
                />
                {screenshotPreview ? (
                  <div className="upload-preview-wrap">
                    <img
                      src={screenshotPreview}
                      alt="Screenshot preview"
                      className="upload-preview-img"
                    />
                    <span className="upload-file-name">
                      ✅ {screenshotFile?.name} (Tap to change)
                    </span>
                  </div>
                ) : (
                  <div className="upload-placeholder">
                    <span className="upload-icon">📤</span>
                    <span>Tap to upload payment screenshot</span>
                  </div>
                )}
              </label>
            </div>

            <div className="form-group">
              <label>UPI Transaction / UTR ID (Recommended)</label>
              <input
                type="text"
                placeholder="Enter 12-digit UTR / Transaction ID"
                value={upiTransactionId}
                onChange={(e) => setUpiTransactionId(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="optional-toggle-btn"
              onClick={() => setShowOptional((prev) => !prev)}
            >
              {showOptional
                ? "▲ Hide Optional UPI Details"
                : "▼ Add Optional Details (Name, Your UPI ID, App)"}
            </button>

            {showOptional && (
              <div className="optional-fields-box">
                <div className="form-group">
                  <label>Name (Optional)</label>
                  <input
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Your UPI ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="Enter UPI ID (e.g., user@gpay)"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>UPI App Name (Optional)</label>
                  <select
                    value={upiAppName}
                    onChange={(e) => setUpiAppName(e.target.value)}
                    className="transfer-type-select"
                  >
                    <option value="">Select UPI App</option>
                    <option value="GOOGLE_PAY">Google Pay</option>
                    <option value="PHONE_PE">PhonePe</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="verify-button"
              disabled={isVerifying || uploading}
            >
              {uploading
                ? "Uploading Screenshot..."
                : isVerifying
                  ? "Submitting..."
                  : "SUBMIT DEPOSIT REQUEST"}
            </button>

            {status === "success" && (
              <p className="status success">
                ✅ Payment Request received,{" "}
                <span className="status error">please wait for approval</span>
              </p>
            )}
            {status === "error" && (
              <p className="status error">
                ❌ Payment verification failed. Please try again.
              </p>
            )}
          </form>
        </div>

        <div className="card deposit-history-card">
          <h3 className="card-title">Deposit History</h3>
          {depositHistory.length === 0 ? (
            <p className="no-history">No deposit history found</p>
          ) : (
            <div className="history-list">
              {depositHistory.map((deposit) => (
                <div key={deposit.id} className="history-item">
                  <div className="history-details">
                    <p>
                      <strong>Type:</strong>{" "}
                      {deposit.transferType === "BANK_TRANSFER"
                        ? "Bank Transfer"
                        : "UPI Transfer"}
                    </p>
                    <p>
                      <strong>Amount:</strong> ₹{deposit.amount || "N/A"}
                    </p>
                    <p>
                      <strong>Transaction ID:</strong>{" "}
                      {deposit.transferDetails?.transactionId || "N/A"}
                    </p>
                    {deposit.transferType === "BANK_TRANSFER" && (
                      <p>
                        <strong>Bank:</strong>{" "}
                        {deposit.transferDetails?.bankName || "N/A"}
                      </p>
                    )}
                    {deposit.transferType === "UPI_TRANSFER" && (
                      <>
                        <p>
                          <strong>UPI ID:</strong>{" "}
                          {deposit.transferDetails?.upiId || "N/A"}
                        </p>
                        <p>
                          <strong>UPI App:</strong>{" "}
                          {deposit.transferDetails?.upiAppName
                            ? deposit.transferDetails.upiAppName === "GOOGLE_PAY"
                              ? "Google Pay"
                              : "PhonePe"
                            : "N/A"}
                        </p>
                      </>
                    )}
                    <p>
                      <strong>Status:</strong>{" "}
                      <span
                        className={`status-${deposit.status.toLowerCase()}`}
                      >
                        {deposit.status === "PENDING"
                          ? "Waiting for admin approval"
                          : deposit.status === "COMPLETED"
                            ? "Amount added to wallet"
                            : deposit.status === "MISMATCH"
                              ? "Amount mismatch — please check and retry"
                              : deposit.status}
                      </span>
                    </p>
                    <p>
                      <strong>Date:</strong>{" "}
                      {new Date(deposit.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Deposit;

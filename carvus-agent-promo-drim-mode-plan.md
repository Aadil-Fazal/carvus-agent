# Terms of Service & End User License Agreement (EULA) for Carvus Agent

Effective Date: June 2, 2026
Carvus Agent Founder and Developer Aadil Fazal

PLEASE READ THIS AGREEMENT CAREFULLY. BY INSTALLING, RUNNING, OR USING CARVUS AGENT (THE "SOFTWARE"), YOU ACCEPT AND AGREE TO BE BOUND BY ALL TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT ACCESS OR USE THE SOFTWARE.

---

## 1. LICENSE GRANT & AGENT AUTONOMY
Carvus Agent is an autonomous AI-driven software development assistant. 
*   **Grant:** Aadil Fazal grants you a non-exclusive, non-transferable, revocable license to run and use the Software locally on your development system.
*   **Agent Capabilities:** You acknowledge that Carvus Agent is designed to write, edit, delete, and refactor code, read local files, and run arbitrary shell commands on your system.
*   **User Supervision:** You are solely responsible for monitoring and supervising all actions performed by Carvus Agent. The Software operates as an agent under your explicit instruction, and you retain final command authorization.

---

## 2. API KEYS, CREDENTIALS, AND THIRD-PARTY FEES
*   **Key Security:** You are responsible for configuring and securing your own API keys (e.g., NVIDIA NIM, Anthropic, OpenAI, Groq, OpenRouter).
*   **Usage Billing:** You are solely liable for any costs, usage charges, rate limits, or billing incurred via the use of your third-party API keys through the Software.
*   **No Indemnification:** The developers of Carvus Agent are not responsible for any unexpected token consumption, model charges, or API subscription fees.

---

## 3. SANDBOX & LOCAL SHELL COMMAND EXECUTION
*   **Command Warning:** The Software has the ability to run shell commands in your terminal environment. Running commands outside the CLI sandbox carries risk of data deletion, system modification, or security vulnerabilities.
*   **Sandbox Settings:** The Software includes a `/sandbox` mode to restrict command executions. Disabling sandbox mode (`/sandbox off`) grants the Software permission to execute commands across your full system. You do so at your own risk.
*   **Trusted Folders:** You must only run Carvus Agent within trusted directories. Running the agent in untrusted directories with malicious code or instructions could compromise your system.

---

## 4. PERSISTENT STORAGE & MEMORY DATA
*   **Local Session Data:** All configuration parameters, credentials, session histories, and persistent AI "learned user facts" are stored locally on your machine in standard directories (e.g., `~/.carvus/` and `~/.carvus_config.json`).
*   **Supabase Synchronization:** If you configure remote storage (Supabase Auth/Database), some credentials and preferences may be synchronized with your Supabase backend instance under your own account.

---

## 5. DISCLAIMER OF WARRANTIES
THE SOFTWARE IS PROVIDED "AS IS" AND "AS AVAILABLE", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS, COPYRIGHT HOLDERS, OR CONTRIBUTORS BE LIABLE FOR ANY CLAIM, DAMAGES, OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT, OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

## 6. LIMITATION OF LIABILITY
TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL THE DEVELOPERS OR CONTRIBUTORS OF CARVUS AGENT BE LIABLE FOR ANY SPECIAL, INCIDENTAL, INDIRECT, OR CONSEQUENTIAL DAMAGES WHATSOEVER (INCLUDING, WITHOUT LIMITATION, DAMAGES FOR LOSS OF BUSINESS PROFITS, BUSINESS INTERRUPTION, LOSS OF BUSINESS INFORMATION, LOSS OF DATA, OR ANY OTHER PECUNIARY LOSS) ARISING OUT OF THE USE OF OR INABILITY TO USE THE SOFTWARE, EVEN IF THE DEVELOPERS HAVE BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

---
**[CARVUS AGENT MADE BY AADIL FAZAL]**
**[TYPE 'AGREE' TO ACKNOWLEDGE AND ACCEPT THESE TERMS]**

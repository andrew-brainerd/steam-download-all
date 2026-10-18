local fs         = require("fs")
local http       = require("http")
local millennium = require("millennium")

local PLUGIN_FILE = "dev.brainerd.download-all.star"
local USER_AGENT = "download-all-updater"

local function plugin_path()
    return millennium.steam_path() .. "/millennium/plugins/" .. PLUGIN_FILE
end

local function from_hex(hex)
    return (hex:gsub("%x%x", function(pair) return string.char(tonumber(pair, 16)) end))
end

---@ffi
---Fetch a text file (the release manifest or a base64-encoded plugin build).
---@param url string
---@return string|nil
function fetch_text(url)
    local response = http.get(url, { timeout = 60, user_agent = USER_AGENT })
    if not response or response.status ~= 200 then return nil end
    return response.body
end

---@ffi
---Replace the installed plugin with a verified build passed as hex.
---@param hex string
---@return boolean
function install_update(hex)
    if #hex == 0 or #hex % 2 ~= 0 or hex:find("[^%x]") then return false end
    local staged = plugin_path() .. ".new"
    local file = io.open(staged, "wb")
    if not file then return false end
    file:write(from_hex(hex))
    file:close()
    if fs.rename(staged, plugin_path(), false) then return true end
    fs.remove(staged)
    return false
end

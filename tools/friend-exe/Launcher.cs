// The .exe for a friend: unpacks the TV the first time, and starts it. Made by build.js, which
// also adds Brand.Name, the name of the app.
// Everything goes in one folder of this user, so it needs no administrator.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle(Brand.Name)]
[assembly: AssemblyProduct(Brand.Name)]
[assembly: AssemblyVersion("1.0.0.0")]

static class Launcher {
  static Stream Resource(string name) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(name); }
  static string Text(Stream s) { using (var r = new StreamReader(s)) return r.ReadToEnd().Trim(); }

  [STAThread]
  static int Main(string[] args) {
    Application.EnableVisualStyles();
    string home = Environment.GetEnvironmentVariable("TV_INSTALL_DIR"); // only for trying it out
    if (string.IsNullOrEmpty(home)) home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "My TV App"); // not the app's name: that can change
    try {
      string mine = Text(Resource("build.txt"));
      string note = Path.Combine(home, "build.txt");
      bool ready = File.Exists(note) && File.ReadAllText(note).Trim() == mine
        && File.Exists(Path.Combine(home, "node.exe")) && File.Exists(Path.Combine(home, "app", "start.js"))
        && !File.Exists(Path.Combine(home, "app", ".cache", "updating"));
      if (!ready) Install(home, note, mine);
      var start = new ProcessStartInfo(Path.Combine(home, "node.exe"), "\"" + Path.Combine(home, "app", "start.js") + "\" --background");
      start.WorkingDirectory = Path.Combine(home, "app");
      start.UseShellExecute = false;
      start.CreateNoWindow = true;
      Process.Start(start);
      return 0;
    } catch (Exception err) {
      MessageBox.Show("The TV could not be set up.\n\n" + err.Message + "\n\nIs it on already? Close it, wait half a minute, and try again.", Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
      return 1;
    }
  }

  static void Install(string home, string note, string mine) {
    Exception failed = null;
    var bar = new ProgressBar { Left = 24, Top = 64, Width = 352, Height = 16 };
    var form = new Form {
      Text = Brand.Name, ClientSize = new Size(400, 104), FormBorderStyle = FormBorderStyle.FixedDialog, ControlBox = false,
      StartPosition = FormStartPosition.CenterScreen, BackColor = Color.FromArgb(2, 30, 60), ForeColor = Color.White, Font = new Font("Segoe UI", 11), Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
    };
    form.Controls.Add(new Label { Text = "Setting up your TV. This takes a moment.", Left = 20, Top = 24, AutoSize = true });
    form.Controls.Add(bar);
    var work = new Thread(delegate () {
      try { Unpack(home, note, mine, delegate (int part) { form.BeginInvoke((MethodInvoker)delegate { bar.Value = part; }); }); } catch (Exception err) { failed = err; }
      form.BeginInvoke((MethodInvoker)delegate { form.Close(); });
    });
    form.Shown += delegate { work.Start(); };
    Application.Run(form);
    if (failed != null) throw failed;
  }

  static void Unpack(string home, string note, string mine, Action<int> progress) {
    Directory.CreateDirectory(home);
    if (File.Exists(note)) File.Delete(note); // written again at the very end, so half a job is done over
    using (var zip = new ZipArchive(Resource("payload.zip"), ZipArchiveMode.Read)) {
      long total = 0, done = 0;
      foreach (var e in zip.Entries) total += e.Length;
      // Old code goes, so a file we no longer have doesn't stay. Settings and names are in .cache, which isn't touched.
      foreach (string part in new[] { "lib", "public", "stations" }) {
        string old = Path.Combine(home, "app", part);
        if (Directory.Exists(old)) Directory.Delete(old, true);
      }
      foreach (var e in zip.Entries) {
        if (e.FullName.EndsWith("/")) continue;
        string path = Path.Combine(home, e.FullName.Replace('/', '\\'));
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        bool same = e.Name == "node.exe" && File.Exists(path) && new FileInfo(path).Length == e.Length;
        if (!same) using (var from = e.Open()) using (var to = File.Create(path)) {
          var buffer = new byte[1 << 20];
          int n;
          while ((n = from.Read(buffer, 0, buffer.Length)) > 0) { to.Write(buffer, 0, n); done += n; progress((int)(100 * done / total)); }
        }
      }
    }
    string cut = Path.Combine(home, "app", ".cache", "updating");
    if (File.Exists(cut)) File.Delete(cut);
    File.WriteAllText(note, mine);
  }
}

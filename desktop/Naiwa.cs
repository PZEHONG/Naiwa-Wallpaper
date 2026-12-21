using System;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("奶蛙 · 自由飞行")]
[assembly: AssemblyProduct("Naiwa Wallpaper")]
[assembly: AssemblyVersion("2.0.0.0")]
[assembly: AssemblyFileVersion("2.0.0.0")]

sealed class Naiwa : Form {
    readonly WebView2 view=new WebView2();
    readonly NotifyIcon tray=new NotifyIcon();
    readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer { Interval=32 };
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NaiwaWallpaper");
    readonly string[] actions={"follow","dive","mute","pause"};
    readonly Keys[] keys={Keys.F,Keys.D,Keys.S,Keys.P};
    readonly ToolStripMenuItem[] items=new ToolStripMenuItem[4];
    readonly bool check;
    bool preview,ready,follow,muted,paused;
    Point? last;
    IntPtr parentWindow;
    string page;
    DateTime deadline;
    int checks;
    bool checking;
    protected override bool ShowWithoutActivation {get{return !preview;}}

    [STAThread]
    static int Main(string[] args){
        bool preview=Array.IndexOf(args,"--preview")>=0,check=Array.IndexOf(args,"--check")>=0;
        bool first;
        using(var gate=new Mutex(true,@"Local\NaiwaWallpaper2"+(preview?"Preview":""),out first)){
            if(!first){
                if(!check)MessageBox.Show("奶蛙已在运行。右键任务栏托盘中的奶蛙图标可控制飞行或退出。","奶蛙 2.0");
                return 2;
            }
            try{
                try { Desktop.SetProcessDpiAwarenessContext(new IntPtr(-4)); }catch(EntryPointNotFoundException){}
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Naiwa(preview,check));
            }catch(Exception e){
                if(!check)MessageBox.Show(e.Message,"奶蛙启动失败");
                return 1;
            }
            GC.KeepAlive(gate);
        }
        return Environment.ExitCode;
    }
    Naiwa(bool preview,bool check){
        this.preview=preview;
        this.check=check;
        Directory.CreateDirectory(home);
        if(check)File.WriteAllText(Path.Combine(home,"check.log"),"");
        Text="奶蛙 · 自由飞行 2.0";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(95,159,191);
        StartPosition=FormStartPosition.Manual;
        FormBorderStyle=FormBorderStyle.None;
        ShowInTaskbar=false;
        Bounds=new Rectangle(-16000,-16000,960,540);
        view.Dock=DockStyle.Fill;
        view.DefaultBackgroundColor=BackColor;
        Controls.Add(view);
        timer.Tick+=Tick;
        if(!check&&File.Exists(Settings)){
            string[] prefs=File.ReadAllLines(Settings);
            follow=Array.IndexOf(prefs,"follow")>=0;
            muted=Array.IndexOf(prefs,"mute")>=0;
        }
    }
    string Settings {get{return Path.Combine(home,"settings.txt");}}
    void Log(string line){
        if(check)File.AppendAllText(Path.Combine(home,"check.log"),line+Environment.NewLine);
    }
    void Fail(string message){
        Log("FAIL "+message);
        Environment.ExitCode=1;
        if(!check)MessageBox.Show(message,"奶蛙 · 无法启动",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        Close();
    }
    void MenuSetup(){
        var menu=new ContextMenuStrip();
        string[] labels={"跟随鼠标","下坠大笑","静音","暂停飞行"};
        for(int i=0;i<keys.Length;i++){
            string command=actions[i];
            var item=items[i]=new ToolStripMenuItem(labels[i]);
            bool registered=Desktop.RegisterHotKey(Handle,i+1,0x4003,keys[i]);
            item.ShortcutKeyDisplayString=registered?"Ctrl + Alt + "+keys[i]:"快捷键被占用";
            Log(command+" registered="+registered);
            item.Click+=delegate{Send(command);};
            menu.Items.Add(item);
        }
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("退出奶蛙",null,delegate{Close();});
        tray.Icon=Icon;
        tray.Text="奶蛙 2.0 · 双击下坠大笑";
        tray.ContextMenuStrip=menu;
        tray.DoubleClick+=delegate{Send("dive");};
        tray.Visible=true;
        RefreshMenu();
    }
    void RefreshMenu(){
        items[0].Checked=follow;
        items[1].Enabled=!paused;
        items[2].Checked=muted;
        items[3].Checked=paused;
        items[3].Text=paused?"继续飞行":"暂停飞行";
    }
    protected override async void OnLoad(EventArgs args){
        base.OnLoad(args);
        try{
            if(!preview){
                parentWindow=Desktop.Attach(Handle);
                if(parentWindow==IntPtr.Zero){
                    if(check){Fail("Desktop attachment failed");return;}
                    preview=true;
                }
            }
            if(preview){
                ShowInTaskbar=true;
                FormBorderStyle=FormBorderStyle.Sizable;
                ClientSize=new Size(960,540);
                CenterToScreen();
            }
            Log("desktop="+parentWindow+" bounds="+Bounds);
            MenuSetup();
            deadline=DateTime.UtcNow.AddSeconds(35);
            timer.Start();
            var options=new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,check?"TestWebView":"WebView"),options);
            if(IsDisposed)return;
            await view.EnsureCoreWebView2Async(env);
            if(IsDisposed)return;
            var core=view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.SetVirtualHostNameToFolderMapping("naiwa.local",Path.Combine(Application.StartupPath,"wallpaper"),CoreWebView2HostResourceAccessKind.Deny);
            page="https://naiwa.local/index.html"+(preview?"":"?desktop");
            core.NavigationStarting+=(s,e)=>{e.Cancel=e.Uri!=page;};
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            core.WebMessageReceived+=Receive;
            core.Navigate(page);
        }catch(Exception e){
            if(!IsDisposed)Fail("请检查 Microsoft Edge WebView2 运行时及程序文件。\n"+e.Message);
        }
    }
    void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=page)return;
        if(e.WebMessageAsJson=="\"ready\""){
            ready=true;
            paused=false;
            last=null;
            RefreshMenu();
            view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {type="init",follow,muted}));
            Log("ready");
            if(!check)tray.ShowBalloonTip(4000,preview?"奶蛙 · 窗口预览":"奶蛙已飞上桌面","Ctrl + Alt + F 跟随鼠标，Ctrl + Alt + D 下坠大笑。右键托盘图标可退出。",ToolTipIcon.Info);
            return;
        }
        var state=json.Deserialize<System.Collections.Generic.Dictionary<string,bool>>(e.WebMessageAsJson);
        follow=state["follow"]; muted=state["muted"]; paused=state["paused"];
        last=null;
        RefreshMenu();
        Log(e.WebMessageAsJson);
        if(!check)File.WriteAllLines(Settings,new[]{follow?"follow":"free",muted?"mute":"sound"});
    }
    void Send(string action){
        if(ready)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {type=action}));
    }
    protected override void WndProc(ref Message m){
        int id=m.Msg==0x312?m.WParam.ToInt32():0;
        if(m.Msg==0x312&&id>=1&&id<=4){Send(actions[id-1]);return;}
        base.WndProc(ref m);
    }
    async void Tick(object sender,EventArgs args){
        if(!preview&&!Desktop.IsWindow(parentWindow)){Close();return;}
        if(!ready){
            if(DateTime.UtcNow>deadline){timer.Stop();Fail("渲染超时，请检查 WebGL 2 支持和 wallpaper 目录。");}
            return;
        }
        if(check&&!checking){
            checking=true;
            try{await Probe();}catch(Exception ex){if(!IsDisposed)Fail(ex.Message);}
            checking=false;
        }else if(!check&&!preview&&follow&&!paused){
            Point pt=Cursor.Position;
            Rectangle screen=Screen.PrimaryScreen.Bounds;
            if(last==pt||!screen.Contains(pt))return;
            last=pt;
            view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {type="pointer",
                x=(pt.X-screen.X)/(double)screen.Width,y=(pt.Y-screen.Y)/(double)screen.Height}));
        }
    }
    async System.Threading.Tasks.Task Probe(){
        // Exercise the packaged host, media decoder and renderer without changing preferences.
        if(DateTime.UtcNow>deadline)throw new Exception("Probe timed out");
        if(checks==0){
            view.CoreWebView2.IsMuted=true;
            Send("follow");Send("dive");
            checks++;
            return;
        }
        string result=await view.CoreWebView2.ExecuteScriptAsync(
            "({width:canvas.width,height:canvas.height,t:elapsed-pilot.started,gl:gl.getError(),follow:pilot.follow,audio:sound.currentTime,folded:viewAt(elapsed).folded})");
        var state=json.Deserialize<System.Collections.Generic.Dictionary<string,object>>(result);
        if(Convert.ToInt32(state["gl"])!=0)throw new Exception("WebGL error");
        if(checks==1&&Convert.ToDouble(state["audio"])>.05&&Convert.ToInt32(state["folded"])==1&&(bool)state["follow"]){
            Log(result);
            Send("mute");Send("pause");
            checks++;
        }else if(checks==2&&paused&&muted){
            Send("pause");
            checks++;
        }else if(checks==3&&!paused&&Convert.ToDouble(state["t"])>5.2&&Convert.ToInt32(state["folded"])==0){
            Log(result);Log("PASS");
            Close();
        }
    }
    protected override void OnFormClosed(FormClosedEventArgs e){
        timer.Dispose();
        for(int i=1;i<=4;i++)Desktop.UnregisterHotKey(Handle,i);
        tray.Visible=false;
        tray.Dispose();
        base.OnFormClosed(e);
    }
}
